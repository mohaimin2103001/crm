import { Hono } from 'hono'
import { DB, type Env, type Row, type Vars } from '../ctx'
import { hmac, id, now, open, same } from '../lib'
import { graph, logOut, reply, upsertLead } from '../core'
import { planOf } from '../plans'
import { today } from '../lib'
export const hooks = new Hono<{ Bindings: Env; Variables: Vars }>()

// Each workspace has its own callback URL. Meta signs the body with that workspace's app secret.
hooks.get('/api/webhooks/meta/:ws', async c => {
  const i = await c.env.DB.prepare('SELECT verify_token FROM integrations WHERE ws=?').bind(c.req.param('ws')).first<Row>()
  return i && c.req.query('hub.mode') === 'subscribe' && same(c.req.query('hub.verify_token') ?? '', i.verify_token) ? c.text((c.req.query('hub.challenge') ?? '').replace(/[^\w-]/g, '')) : c.text('Forbidden', 403)
})
hooks.post('/api/webhooks/meta/:ws', async c => {
  const ws = c.req.param('ws'); if (+(c.req.header('content-length') ?? 0) > 1e6) return c.text('Too large', 413)
  const i = await c.env.DB.prepare('SELECT app_secret FROM integrations WHERE ws=?').bind(ws).first<Row>(); if (!i?.app_secret) return c.text('Forbidden', 403)
  const body = await c.req.arrayBuffer(), sig = 'sha256=' + await hmac(await open(c.env.APP_KEY, i.app_secret), body)
  if (!same(sig, c.req.header('x-hub-signature-256') ?? '')) return c.text('Bad signature', 403)
  // Save first, answer Meta at once, then process. Anything that fails is retried by the scheduled job.
  const ev = { id: id(), ws, payload: new TextDecoder().decode(body) }
  await c.env.DB.prepare('INSERT INTO hook_events(id,ws,payload,created) VALUES(?,?,?,?)').bind(ev.id, ws, ev.payload, now()).run()
  c.executionCtx.waitUntil(processEvent(c.env, ev)); return c.text('ok')
})

export async function processEvent(env: Env, ev: { id: string; ws: string; payload: string }) {
  const db = new DB(env.DB, ev.ws)
  // Claim the event so the webhook and the retry job never process it at the same time.
  if (!await db.run("UPDATE hook_events SET status='busy',tries=tries+1,created=? WHERE id=? AND status IN('new','failed')", now(), ev.id)) return
  try {
    const w = await db.one('SELECT * FROM workspaces WHERE id=?', ev.ws), p = JSON.parse(ev.payload) as Row
    if (w && !w.suspended) for (const e of p.entry ?? []) for (const ch of e.changes ?? []) {
      if (p.object === 'whatsapp_business_account' && ch.field === 'messages') await onWa(env, db, w, ch.value)
      else if (p.object === 'page' && ch.field === 'leadgen') await onLead(env, db, w, ch.value)
    }
    await db.run('DELETE FROM hook_events WHERE id=?', ev.id)
  } catch (e) { console.error('hook', ev.ws, (e as Error).message); await db.run("UPDATE hook_events SET status='failed',error=? WHERE id=?", (e as Error).message.slice(0, 300), ev.id) }
}

async function onLead(env: Env, db: DB, w: Row, v: Row) {
  const lead = String(v.leadgen_id ?? ''); if (!/^\d+$/.test(lead) || await db.one('SELECT 1 FROM lead_seen WHERE ws=? AND lead_id=?', db.ws, lead)) return
  const i = await db.one('SELECT page_token,page_id FROM integrations WHERE ws=?', db.ws); if (!i?.page_token) throw new Error('Page access token is missing')
  const j = await graph(env, `${lead}?fields=field_data,ad_id,ad_name,campaign_name,created_time`, await open(env.APP_KEY, i.page_token)), F: Record<string, string> = {}
  for (const q of j.field_data ?? []) F[String(q.name).toLowerCase()] = (q.values ?? []).join(', ')
  const g = (...k: string[]) => { for (const n of k) if (F[n]) return F[n] }
  await upsertLead(db, w, { name: g('full_name', 'name') ?? [F.first_name, F.last_name].filter(Boolean).join(' '), phone: g('phone_number', 'phone', 'whatsapp_number'), email: g('email', 'work_email'), company: F.company_name, source: 'facebook', ad_id: j.ad_id, ad_name: j.ad_name, campaign: j.campaign_name, deal: true, note: 'Facebook lead form\n' + Object.entries(F).map(([k, x]) => `${k.replace(/_/g, ' ')}: ${x}`).join('\n') })
  await db.run('INSERT OR IGNORE INTO lead_seen(ws,lead_id) VALUES(?,?)', db.ws, lead)
}

const RANK: Record<string, number> = { sent: 1, delivered: 2, read: 3, failed: 4 }
async function onWa(env: Env, db: DB, w: Row, v: Row) {
  const i = await db.one('SELECT wa_phone_id FROM integrations WHERE ws=?', db.ws); if (!i || String(v.metadata?.phone_number_id) !== i.wa_phone_id) return
  for (const s of v.statuses ?? []) {
    const r = RANK[s.status]; if (!r) continue; const err = s.errors?.[0] ? `${s.errors[0].title ?? ''} ${s.errors[0].error_data?.details ?? ''}`.trim().slice(0, 300) : null
    for (const t of ['messages', 'recipients']) await db.run(`UPDATE ${t} SET status=?,error=COALESCE(?,error) WHERE ws=? AND wa_id=? AND ?>CASE status WHEN 'sent' THEN 1 WHEN 'delivered' THEN 2 WHEN 'read' THEN 3 WHEN 'failed' THEN 4 ELSE 0 END`, s.status, err, db.ws, s.id, r)
  }
  for (const m of v.messages ?? []) {
    const phone = String(m.from ?? '').replace(/\D/g, ''); if (!phone || m.type === 'reaction') continue
    if (await db.one('SELECT id FROM messages WHERE ws=? AND wa_id=?', db.ws, m.id)) continue
    const name = (v.contacts ?? []).find((q: Row) => q.wa_id === m.from)?.profile?.name ?? '+' + phone, ad = m.referral?.source_type === 'ad' ? m.referral as Row : null, med = m[m.type]?.id ? m[m.type] : null
    const text: string = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? med?.caption ?? (m.location ? `📍 ${m.location.latitude}, ${m.location.longitude}` : med ? '' : `[${m.type}]`), at = new Date(+m.timestamp * 1000 || Date.now()).toISOString()
    let cv = await db.one('SELECT * FROM conversations WHERE ws=? AND phone=?', db.ws, phone); const first = !cv
    if (!cv?.contact || ad) {
      const L = await upsertLead(db, w, { name, phone, source: ad ? 'whatsapp_ad' : 'whatsapp', ad_id: ad?.source_id, ad_name: ad?.headline, deal: true, note: ad ? `Came from a click-to-WhatsApp ad: ${ad.headline ?? ad.source_id}` : first ? 'First message on WhatsApp' : undefined })
      if (!cv) { const own = await db.one('SELECT owner FROM contacts WHERE id=? AND ws=?', L.cid, db.ws); const cid = await (async () => { const n = id(); await db.run('INSERT OR IGNORE INTO conversations(id,ws,contact,phone,name,assigned,last_at) VALUES(?,?,?,?,?,?,?)', n, db.ws, L.cid, phone, name, own?.owner ?? null, at); return n })(); cv = await db.one('SELECT * FROM conversations WHERE ws=? AND phone=?', db.ws, phone) ?? { id: cid } } else await db.run('UPDATE conversations SET contact=? WHERE id=? AND ws=?', L.cid, cv.id, db.ws)
    }
    const q = cv as Row
    if (!await db.run('INSERT OR IGNORE INTO messages(id,ws,conv,dir,kind,body,media,wa_id,created) VALUES(?,?,?,?,?,?,?,?,?)', id(), db.ws, q.id, 'in', m.type, text, med ? JSON.stringify({ id: med.id, mime: med.mime_type, name: med.filename }) : null, m.id, at)) continue
    await db.run("UPDATE conversations SET last_at=?,last_in=?,waiting_since=COALESCE(waiting_since,?),unread=unread+1,status='open',preview=?,from_ad=CASE WHEN ? THEN 1 ELSE from_ad END,free_until=CASE WHEN ? THEN NULL ELSE free_until END WHERE id=? AND ws=?", at, at, at, (text || `[${m.type}]`).slice(0, 120), ad ? 1 : 0, ad ? 1 : 0, q.id, db.ws)
    const fresh = (await db.one('SELECT * FROM conversations WHERE id=? AND ws=?', q.id, db.ws))!
    if (/^\s*(stop|unsubscribe|বন্ধ)\s*[.!]?\s*$/i.test(text)) { await db.run('UPDATE contacts SET opted_out=1,consent=0 WHERE id=? AND ws=?', fresh.contact, db.ws); await db.ins('activities', { contact: fresh.contact, uid: null, kind: 'note', body: 'Opted out of offers by replying STOP.' }); continue }
    await db.run("UPDATE recipients SET status='read' WHERE ws=? AND contact=? AND status IN('sent','delivered')", db.ws, fresh.contact)
    if (planOf(w as any, today(w.tz)).sync) await auto(env, db, fresh, text, first).catch(e => console.error('auto reply', (e as Error).message))
  }
}
async function auto(env: Env, db: DB, cv: Row, text: string, first: boolean) {
  const rs = await db.all('SELECT * FROM rules WHERE ws=? AND active=1 ORDER BY created', db.ws); if (!rs.length) return
  const low = text.toLowerCase(), hit = rs.find(q => q.kind === 'keyword' && String(q.keyword).toLowerCase().split(',').some(k => k.trim() && low.includes(k.trim()))) ?? (first ? rs.find(q => q.kind === 'welcome') : undefined)
  if (!hit) return
  // One automatic answer per rule per chat per hour, so two bots can never talk in circles.
  if (await db.one("SELECT id FROM messages WHERE ws=? AND conv=? AND dir='out' AND kind=? AND created>?", db.ws, cv.id, 'auto:' + hit.id, new Date(Date.now() - 36e5).toISOString())) return
  await reply(env, db, cv, hit.reply, null, 'auto:' + hit.id)
}
export { logOut }
