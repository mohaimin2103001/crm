import type { Context } from 'hono'
import { Oops, id, now, sha, today, type Raw } from './lib'
import { tr, type Lang } from './i18n'
import { planOf, type Plan } from './plans'

export type Env = { DB: D1Database; FILES: R2Bucket; ASSETS: Fetcher; APP_KEY: string; SETUP_TOKEN?: string; GRAPH?: string; BREVO?: string; APP_URL: string }
export type Vars = { x: X }
export type C = Context<{ Bindings: Env; Variables: Vars }>
export type Row = Record<string, any>
export type Area = 'sales' | 'money' | 'projects' | 'any' | 'admin' | 'owner'

/** Database access. Every tenant query carries the workspace id explicitly; ins/upd/own/del add it themselves. */
export class DB {
  constructor(public d1: D1Database, public ws = '') {}
  async all<T = Row>(sql: string, ...p: unknown[]) { return (await this.d1.prepare(sql).bind(...p).all<T>()).results }
  async one<T = Row>(sql: string, ...p: unknown[]) { return this.d1.prepare(sql).bind(...p).first<T>() }
  async run(sql: string, ...p: unknown[]) { return (await this.d1.prepare(sql).bind(...p).run()).meta.changes }
  stmtIns(table: string, o: Row) { const k = Object.keys(o); return this.d1.prepare(`INSERT INTO ${table}(${k.join(',')}) VALUES(${k.map(() => '?').join(',')})`).bind(...k.map(x => o[x] ?? null)) }
  async ins(table: string, o: Row) { const r: Row = { id: id(), ws: this.ws, created: now(), ...o }; await this.stmtIns(table, r).run(); return r.id as string }
  async upd(table: string, rid: string, o: Row) { const k = Object.keys(o); return this.run(`UPDATE ${table} SET ${k.map(x => x + '=?').join(',')} WHERE id=? AND ws=?`, ...k.map(x => o[x] ?? null), rid, this.ws) }
  async del(table: string, rid: string) { return this.run(`DELETE FROM ${table} WHERE id=? AND ws=?`, rid, this.ws) }
  async own<T = Row>(table: string, rid: string | null | undefined): Promise<T & Row> { const r = rid ? await this.one(`SELECT * FROM ${table} WHERE id=? AND ws=?`, rid, this.ws) : null; if (!r) throw new Oops('We could not find that record.', 404); return r as T & Row }
  /** Validates an optional reference so a form can never point at another workspace's record. */
  async ref(table: string, rid: string | undefined) { return rid ? (await this.own(table, rid)).id as string : null }
  async memberRef(uid: string | undefined) { if (!uid) return null; if (!await this.one('SELECT uid FROM members WHERE ws=? AND uid=?', this.ws, uid)) throw new Oops('That person is not in your team.'); return uid }
}

export class X {
  db: DB; lang: Lang = 'en'; theme = 'light'; u: Row | null = null; ws: Row | null = null; role = ''; access: string[] = []; sid = ''; path: string
  constructor(public c: C) { this.db = new DB(c.env.DB); this.path = c.req.path }
  get env() { return this.c.env }
  get W() { return this.ws! }
  get U() { return this.u! }
  get day() { return today(this.ws?.tz) }
  get plan(): Plan { return planOf(this.ws as any, this.day) }
  get origin() { return new URL(this.c.req.url).origin }
  t = (s: string, v?: Row) => tr(this.lang, s, v)
  q(k: string) { return this.c.req.query(k)?.trim() ?? '' }
  p(k: string) { return this.c.req.param(k) ?? '' }
  get isAdmin() { return this.role === 'owner' || this.role === 'admin' }
  can(a: Area, write = false) {
    if (!this.ws) return false
    if (a === 'owner') return this.role === 'owner'
    if (this.isAdmin) return true
    if (a === 'admin') return false
    if (write && this.role === 'viewer') return false
    return a === 'any' || this.access.includes(a)
  }
  private _f?: Record<string, string>; files: Record<string, File> = {}; multi: Record<string, string[]> = {}
  async form() {
    if (this._f) return this._f
    if (+(this.c.req.header('content-length') ?? 0) > 6e6) throw new Oops('That upload is too large.', 413)
    const o: Record<string, string> = {}
    for (const [k, v] of (await this.c.req.formData()).entries()) {
      if (typeof v === 'string') { o[k] = v.trim().slice(0, 20000); (this.multi[k] ??= []).push(o[k]) } else if ((v as File).size) this.files[k] = v as File
    }
    return this._f = o
  }
  async need(k: string, label: string) { const v = (await this.form())[k]; if (!v) throw new Oops(this.t('{f} is required.', { f: this.t(label) })); return v }
  pick(v: string | undefined, allowed: readonly string[], dflt = allowed[0]) { return v && allowed.includes(v) ? v : dflt }
  audit(action: string, detail = '') { return this.db.ins('audit', { uid: this.u?.id, action, detail: detail.slice(0, 300) }) }
  act(contact: string, kind: string, body: string) { return this.db.ins('activities', { contact, uid: this.u?.id ?? null, kind, body: body.slice(0, 4000) }) }
  go(url: string, msg = '') { if (msg) this.c.header('Set-Cookie', `flash=${encodeURIComponent(msg)}; Path=/; Max-Age=20; HttpOnly; SameSite=Lax`, { append: true }); return this.c.redirect(url, 303) }
  html(r: Raw, status = 200) { return this.c.html(r.s, status as any) }
}

const cookie = (c: C, k: string) => { const m = (c.req.header('cookie') ?? '').match(new RegExp('(?:^|;\\s*)' + k + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : '' }
export const getCookie = cookie
const secure = (c: C) => c.req.url.startsWith('https:') ? '; Secure' : ''

export async function load(c: C) {
  const x = new X(c)
  x.lang = cookie(c, 'lang') === 'bn' ? 'bn' : 'en'; x.theme = cookie(c, 'theme') === 'dark' ? 'dark' : 'light'
  const tok = cookie(c, 'anq')
  if (tok) {
    x.sid = await sha(tok)
    const s = await x.db.one('SELECT s.ws sws,u.* FROM sessions s JOIN users u ON u.id=s.uid WHERE s.id=? AND s.exp>?', x.sid, now())
    if (s) {
      x.u = s
      const m = await x.db.one('SELECT m.role,m.access,w.* FROM members m JOIN workspaces w ON w.id=m.ws WHERE m.uid=? ORDER BY (m.ws=?) DESC,m.created LIMIT 1', s.id, s.sws ?? '')
      if (m) { x.ws = m; x.role = m.role; x.access = String(m.access).split(',').filter(Boolean); x.db.ws = m.id }
    }
  }
  return x
}
export async function signIn(x: X, uid: string, ws: string | null) {
  const { secret } = await import('./lib'); const tok = secret()
  await x.db.run('INSERT INTO sessions(id,uid,ws,exp,created) VALUES(?,?,?,?,?)', await sha(tok), uid, ws, new Date(Date.now() + 30 * 864e5).toISOString(), now())
  x.c.header('Set-Cookie', `anq=${tok}; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax${secure(x.c)}`, { append: true })
}
export const setCookie = (x: X, k: string, v: string, age = 31536000) => x.c.header('Set-Cookie', `${k}=${encodeURIComponent(v)}; Path=/; Max-Age=${age}; SameSite=Lax${k === 'anq' ? '; HttpOnly' : ''}${secure(x.c)}`, { append: true })

/** Fixed-window limiter in D1. Throws 429 once `max` is exceeded. */
export async function limit(x: X, key: string, max: number, secs: number) {
  const t = Math.floor(Date.now() / 1000)
  const r = await x.db.one<{ n: number }>('INSERT INTO rate(k,n,reset) VALUES(?1,1,?2) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN reset<?3 THEN 1 ELSE n+1 END, reset=CASE WHEN reset<?3 THEN ?2 ELSE reset END RETURNING n', key, t + secs, t)
  if (r && r.n > max) throw new Oops('Too many attempts. Please wait a few minutes and try again.', 429)
}
export const ip = (x: X) => x.c.req.header('cf-connecting-ip') ?? 'local'

/** Route guard: signed in, in a workspace, and allowed. Any non-GET request counts as a write. */
export const A = (area: Area = 'any') => async (c: C, next: () => Promise<void>) => {
  const x = c.get('x')
  if (!x.u) return c.redirect('/login', 302)
  if (!x.ws) return c.redirect(x.u.is_admin ? '/admin' : '/new-workspace', 302)
  if (x.ws.suspended) throw new Oops('This workspace is paused. Please contact AutoNovaQ on WhatsApp.', 403)
  if (!x.can(area, c.req.method !== 'GET')) throw new Oops('You do not have access to this. Ask the workspace owner.', 403)
  await next()
}
export const team = (x: X) => x.db.all('SELECT u.id,u.name,u.email,m.role,m.access,m.bill_rate,m.cost_rate FROM members m JOIN users u ON u.id=m.uid WHERE m.ws=? ORDER BY m.created', x.W.id)
export async function platform(db: DB) { const o: Record<string, string> = { whatsapp: '8801648234724', messenger: 'autonovaq', bkash: '', bkash_type: 'Personal' }; for (const r of await db.all('SELECT k,v FROM platform')) o[r.k] = r.v; return o }
export async function roomForContact(x: X, n = 1) { const c = await x.db.one<{ n: number }>('SELECT COUNT(*) n FROM contacts WHERE ws=?', x.W.id); if (c!.n + n > x.plan.contacts) throw new Oops(x.t('Your {p} plan holds {n} clients. Upgrade in Billing to add more.', { p: x.plan.name, n: x.plan.contacts }), 402) }
