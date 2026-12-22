// Logic shared by screens, webhooks and scheduled jobs. Works without a signed-in user.
import { DB, type Env, type Row } from './ctx'
import { Oops, id, isEmail, normPhone, now, open, secret, today } from './lib'

export const SOURCES = ['manual', 'facebook', 'whatsapp', 'whatsapp_ad', 'website', 'referral', 'phone', 'walkin', 'other'] as const
export const STAGES = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'] as const
export const GRAPH = (e: Env) => e.GRAPH ?? 'https://graph.facebook.com/v27.0'

export async function graph(env: Env, path: string, token: string, body?: unknown): Promise<Row> {
  const u = path.startsWith('https://') ? path : `${GRAPH(env)}/${path}`
  let res: Response
  try { res = await fetch(u, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) }) } catch { throw new Oops('Meta did not answer. Please try again.', 502) }
  const j = await res.json<Row>().catch(() => ({} as Row))
  if (!res.ok || j.error) throw new Oops(`Meta: ${j.error?.error_user_msg ?? j.error?.message ?? 'HTTP ' + res.status}`, 502)
  return j
}
export async function nextOwner(db: DB, w: Row) {
  if (!w.auto_assign) return null
  const m = (await db.all<{ uid: string }>("SELECT uid FROM members WHERE ws=? AND role<>'viewer' AND (role IN('owner','admin') OR access LIKE '%sales%') ORDER BY created,uid", db.ws)).map(v => v.uid)
  if (!m.length) return null
  const o = m[(m.indexOf(w.assign_last) + 1) % m.length]; w.assign_last = o
  await db.run('UPDATE workspaces SET assign_last=? WHERE id=?', o, db.ws); return o
}
export const findContact = async (db: DB, phone: string, email: string) => (phone ? await db.one('SELECT * FROM contacts WHERE ws=? AND phone_norm=? LIMIT 1', db.ws, phone) : null) ?? (email ? await db.one('SELECT * FROM contacts WHERE ws=? AND email=? LIMIT 1', db.ws, email) : null)

export type LeadIn = { name?: string; phone?: string; email?: string; company?: string; source: string; note?: string; ad_id?: string; ad_name?: string; campaign?: string; consent?: string; deal?: boolean }
/** Creates a lead or adds to the existing contact. Inbound leads are never dropped because of plan limits. */
export async function upsertLead(db: DB, w: Row, l: LeadIn) {
  const phone = normPhone(l.phone), email = isEmail(l.email ?? '') ? l.email!.toLowerCase() : '', old = await findContact(db, phone, email), day = today(w.tz)
  let cid: string
  if (old) {
    cid = old.id
    await db.run('UPDATE contacts SET email=COALESCE(email,?),phone=COALESCE(phone,?),phone_norm=COALESCE(phone_norm,?),ad_id=COALESCE(ad_id,?),ad_name=COALESCE(ad_name,?),campaign=COALESCE(campaign,?),follow_up=CASE WHEN follow_up IS NULL OR follow_up>? THEN ? ELSE follow_up END WHERE id=? AND ws=?', email || null, l.phone || null, phone || null, l.ad_id ?? null, l.ad_name ?? null, l.campaign ?? null, day, day, cid, db.ws)
  } else {
    cid = id()
    await db.ins('contacts', { id: cid, name: (l.name || l.phone || l.email || 'New lead').slice(0, 120), company: l.company, email: email || null, phone: l.phone || null, phone_norm: phone || null, source: l.source, follow_up: day, owner: await nextOwner(db, w), consent: l.consent ? 1 : 0, consent_at: l.consent ? now() : null, consent_src: l.consent ?? null, unsub_key: secret(), ad_id: l.ad_id, ad_name: l.ad_name, campaign: l.campaign })
    if (l.deal) await db.ins('deals', { contact: cid, title: (l.name || 'New lead').slice(0, 120), currency: w.currency, source: l.source })
  }
  if (l.note) await db.ins('activities', { contact: cid, uid: null, kind: 'lead', body: l.note.slice(0, 4000) })
  return { cid, isNew: !old }
}

export async function waCreds(env: Env, db: DB) { const i = await db.one('SELECT * FROM integrations WHERE ws=?', db.ws); return i?.wa_token && i.wa_phone_id ? { phone: i.wa_phone_id as string, waba: i.wa_waba_id as string | null, token: await open(env.APP_KEY, i.wa_token), adToken: i.ad_token ? await open(env.APP_KEY, i.ad_token) : '' } : null }
export async function waSend(env: Env, db: DB, to: string, msg: Row): Promise<string> {
  const k = await waCreds(env, db); if (!k) throw new Oops('Connect WhatsApp in Integrations first.')
  const j = await graph(env, `${k.phone}/messages`, k.token, { messaging_product: 'whatsapp', recipient_type: 'individual', to, ...msg }); return j.messages?.[0]?.id ?? ''
}
export const inWindow = (cv: Row) => !!cv.last_in && Date.now() - +new Date(cv.last_in) < 864e5
/** Free-form reply inside the 24-hour window; records the message and stops the waiting clock. */
export async function reply(env: Env, db: DB, cv: Row, text: string, uid: string | null, kind = 'text') {
  if (!inWindow(cv)) throw new Oops('More than 24 hours have passed since the customer wrote. Send an approved template instead.')
  const wid = await waSend(env, db, cv.phone, { type: 'text', text: { body: text, preview_url: true } })
  await logOut(db, cv, text, wid, uid, kind)
}
export async function logOut(db: DB, cv: Row, body: string, wid: string, uid: string | null, kind: string) {
  const t = now(), auto = uid === null
  await db.ins('messages', { conv: cv.id, dir: 'out', kind, body, wa_id: wid || null, status: 'sent', uid, created: t })
  // A reply to someone who came from an ad opens Meta's free window of up to seven days.
  const free = cv.from_ad && !cv.free_until && inWindow(cv) ? new Date(Date.now() + 7 * 864e5).toISOString() : cv.free_until
  await db.run(`UPDATE conversations SET last_at=?,preview=?,free_until=?${auto ? '' : ',unread=0,waiting_since=NULL'} WHERE id=? AND ws=?`, t, body.slice(0, 120), free ?? null, cv.id, db.ws)
  if (!auto && cv.contact) await db.run("UPDATE deals SET stage='contacted' WHERE ws=? AND contact=? AND stage='new'", db.ws, cv.contact)
}
/** Sends through the workspace's own Brevo account. */
export async function email(env: Env, db: DB, to: { email: string; name?: string }, subject: string, html: string) {
  const i = await db.one('SELECT * FROM integrations WHERE ws=?', db.ws); if (!i?.brevo_key || !i.sender_email) throw new Oops('Connect Brevo in Integrations to send email.')
  const res = await fetch(env.BREVO ?? 'https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': await open(env.APP_KEY, i.brevo_key), 'Content-Type': 'application/json' }, body: JSON.stringify({ sender: { name: i.sender_name || 'AutoNovaQ CRM', email: i.sender_email }, to: [{ email: to.email, name: to.name || to.email }], subject, htmlContent: html }), signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Oops(`Brevo: ${(await res.json<Row>().catch(() => ({} as Row))).message ?? 'HTTP ' + res.status}`, 502)
}
/** Pulls the last days of ad results. Money is stored in minor units. */
export async function syncAds(env: Env, db: DB, daysBack = 7) {
  const i = await db.one('SELECT * FROM integrations WHERE ws=?', db.ws); if (!i?.ad_account || !i.ad_token) throw new Oops('Connect your ad account in Integrations first.')
  const token = await open(env.APP_KEY, i.ad_token), acc = 'act_' + String(i.ad_account).replace(/\D/g, ''), d = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)
  let url: string | undefined = `${acc}/insights?level=ad&time_increment=1&limit=200&fields=ad_id,ad_name,campaign_name,spend,impressions,clicks,account_currency&time_range=${encodeURIComponent(JSON.stringify({ since: d(daysBack), until: d(0) }))}`, n = 0
  try {
    for (let p = 0; url && p < 20; p++) {
      const j: Row = await graph(env, url, token)
      const st = (j.data as Row[]).map(r => db.d1.prepare('INSERT INTO ads_daily(ws,ad_id,day,ad_name,campaign,currency,spend,impressions,clicks) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(ws,ad_id,day) DO UPDATE SET ad_name=excluded.ad_name,campaign=excluded.campaign,currency=excluded.currency,spend=excluded.spend,impressions=excluded.impressions,clicks=excluded.clicks').bind(db.ws, r.ad_id, r.date_start, r.ad_name, r.campaign_name, r.account_currency ?? '', Math.round(+r.spend * 100), +r.impressions || 0, +r.clicks || 0))
      if (st.length) await db.d1.batch(st); n += st.length
      const nx: string | undefined = j.paging?.next; url = nx && nx.startsWith(GRAPH(env).split('/').slice(0, 3).join('/')) ? nx.replace(/([?&])access_token=[^&]*/, '$1') : undefined
    }
    await db.run('UPDATE integrations SET ads_synced=?,ads_error=NULL WHERE ws=?', now(), db.ws); return n
  } catch (e) { await db.run('UPDATE integrations SET ads_synced=?,ads_error=? WHERE ws=?', now(), (e as Error).message.slice(0, 300), db.ws); throw e }
}
