import { DB, type Env, type Row } from './ctx'
import { addDays, calc, days, now, secret, today } from './lib'
import { planOf } from './plans'
import { syncAds } from './core'
import { nextNo, nextRun, sendDoc } from './routes/money'
import { sendBatch } from './routes/grow'
import { processEvent } from './routes/hooks'

const ago = (min: number) => new Date(Date.now() - min * 6e4).toISOString()
const step = async (name: string, f: () => Promise<unknown>) => { try { await f() } catch (e) { console.error('job', name, (e as Error).message) } }
/** Runs every 15 minutes. Each part is independent, so one failure never stops the others. */
export async function cron(env: Env) {
  const db = new DB(env.DB)
  await step('webhooks', () => webhooks(env, db)); await step('recurring', () => recurring(env, db)); await step('reminders', () => reminders(env, db)); await step('campaigns', () => campaigns(env, db)); await step('ads', () => ads(env, db))
  await step('cleanup', async () => { await db.run('DELETE FROM rate WHERE reset<?', Math.floor(Date.now() / 1000) - 3600); for (const t of ['sessions', 'resets', 'invites']) await db.run(`DELETE FROM ${t} WHERE exp<?`, now()) })
}
export async function webhooks(env: Env, db: DB) {
  await db.run("UPDATE hook_events SET status='failed' WHERE status='busy' AND created<?", ago(10))
  await db.run("DELETE FROM hook_events WHERE status='failed' AND tries>=96")
  for (const e of await db.all("SELECT id,ws,payload FROM hook_events WHERE (status='new' AND created<?) OR status='failed' ORDER BY created LIMIT 100", ago(2))) await processEvent(env, e as any)
}
export async function recurring(env: Env, db: DB) {
  const rs = await db.all("SELECT * FROM recurring WHERE active=1 AND next_run<=? ORDER BY next_run LIMIT 200", addDays(today('UTC'), 1))
  for (const r of rs) await step('recurring ' + r.id, async () => {
    const w = await db.one('SELECT * FROM workspaces WHERE id=?', r.ws); if (!w || w.suspended || r.next_run > today(w.tz)) return; const T = new DB(env.DB, r.ws), P = planOf(w as any, today(w.tz))
    if (r.end_date && r.next_run > r.end_date) { await T.upd('recurring', r.id, { active: 0 }); return }
    if ((await T.one<{ n: number }>("SELECT COUNT(*) n FROM docs WHERE ws=? AND kind='invoice' AND substr(created,1,7)=?", r.ws, now().slice(0, 7)))!.n >= P.invoices) return
    const next = nextRun(r.next_run, r.freq, r.anchor)
    // Move the date first. If two runs overlap, only one gets to create the invoice.
    if (!await T.run('UPDATE recurring SET next_run=?,active=CASE WHEN ? THEN 0 ELSE active END WHERE id=? AND ws=? AND next_run=?', next, r.end_date && next > r.end_date ? 1 : 0, r.id, r.ws, r.next_run)) return
    const d: Row = { kind: 'invoice', number: await nextNo(T, 'inv'), contact: r.contact, currency: r.currency, issue: r.next_run, due: addDays(r.next_run, r.due_days), lang: r.lang, status: 'draft', items: r.items, discount: r.discount, discount_type: r.discount_type, ...calc(JSON.parse(r.items), r.discount, r.discount_type), notes: r.notes, key: secret(), recurring: r.id, paid: 0 }
    d.id = await T.ins('docs', d); await T.ins('activities', { contact: r.contact, uid: null, kind: 'invoice', body: `${d.number}: ${r.title}` })
    if (r.auto_send) { const q = await T.one('SELECT * FROM contacts WHERE id=? AND ws=?', r.contact, r.ws); if (q?.email) await sendDoc(env, T, w, d, q, env.APP_URL) }
  })
}
export async function reminders(env: Env, db: DB) {
  for (const w of await db.all("SELECT w.* FROM workspaces w JOIN integrations i ON i.ws=w.id WHERE w.auto_rem=1 AND w.suspended=0 AND i.brevo_key IS NOT NULL")) {
    const hr = +new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: w.tz }).format(new Date()); if (!env.GRAPH && (hr < 10 || hr >= 19)) continue
    const T = new DB(env.DB, w.id), day = today(w.tz)
    for (const d of await T.all("SELECT * FROM docs WHERE ws=? AND kind='invoice' AND status IN('sent','partial') AND due IS NOT NULL AND due<=? AND due>=? AND (last_rem IS NULL OR last_rem<=?) LIMIT 50", w.id, addDays(day, w.rem_before), addDays(day, -90), addDays(day, -1))) await step('reminder ' + d.id, async () => {
      // One note before the due date, then one every few days once it is late.
      const late = d.due < day; if (d.last_rem && (!late || (d.last_rem > d.due && days(d.last_rem, day) < w.rem_every))) return
      const q = await T.one('SELECT * FROM contacts WHERE id=? AND ws=?', d.contact, w.id); if (!q?.email) return
      if (await T.run('UPDATE docs SET last_rem=? WHERE id=? AND ws=? AND last_rem IS ?', day, d.id, w.id, d.last_rem ?? null)) await sendDoc(env, T, w, d, q, env.APP_URL, true)
    })
  }
}
export async function campaigns(env: Env, db: DB) {
  await db.run("UPDATE recipients SET status='failed',error='Interrupted. Not sent again, to avoid sending twice.' WHERE status='busy' AND campaign IN(SELECT id FROM campaigns WHERE status='sending' AND sent_at<?)", ago(60))
  for (const m of await db.all("SELECT m.* FROM campaigns m JOIN workspaces w ON w.id=m.ws WHERE m.status='sending' AND m.channel<>'link' AND w.suspended=0 ORDER BY m.sent_at LIMIT 10")) await step('campaign ' + m.id, () => sendBatch(env, new DB(env.DB, m.ws), m, env.APP_URL))
}
export async function ads(env: Env, db: DB) {
  for (const w of await db.all('SELECT w.* FROM workspaces w JOIN integrations i ON i.ws=w.id WHERE i.ad_token IS NOT NULL AND w.suspended=0 AND (i.ads_synced IS NULL OR i.ads_synced<?) LIMIT 10', ago(360))) if (planOf(w as any, today(w.tz)).sync) await step('ads ' + w.id, () => syncAds(env, new DB(env.DB, w.id), 7))
}
