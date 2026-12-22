// Small, dependency-free helpers: safe HTML, money, dates, crypto, CSV.
export class Raw { constructor(public s: string) {} toString() { return this.s } }
export const raw = (s: string) => new Raw(s)
export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const out = (v: unknown): string => v == null || v === false || v === true ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(out).join('') : esc(String(v))
/** Tagged template that escapes every value unless it is already Raw. */
export const h = (s: TemplateStringsArray, ...v: unknown[]) => new Raw(s.reduce((a, p, i) => a + p + (i < v.length ? out(v[i]) : ''), ''))

export class Oops extends Error { constructor(msg: string, public status = 400) { super(msg) } }

const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const enc = new TextEncoder()
export const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map(x => x.toString(16).padStart(2, '0')).join('')
export const rnd = (n = 12) => b64u(crypto.getRandomValues(new Uint8Array(n)))
export const id = () => rnd(12)
export const secret = () => rnd(24)
export const sha = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)))
export const same = (a: string, b: string) => { const x = enc.encode(a), y = enc.encode(b); if (x.length !== y.length) return false; let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0 }

const ITER = 100000
const derive = async (pw: string, salt: Uint8Array, it: number) => {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: it }, k, 256))
}
export const hashPw = async (pw: string) => { const s = crypto.getRandomValues(new Uint8Array(16)); return `pbkdf2$${ITER}$${b64u(s)}$${b64u(await derive(pw, s, ITER))}` }
export const checkPw = async (pw: string, stored: string) => { const [, it, s, k] = stored.split('$'); return same(b64u(await derive(pw, unb64u(s), +it)), k) }

const aes = async (key: string) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode(key)), 'AES-GCM', false, ['encrypt', 'decrypt'])
export const seal = async (key: string, s: string) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64u(iv) + '.' + b64u(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(key), enc.encode(s)))) }
export const open = async (key: string, s: string | null | undefined) => { if (!s) return ''; const [iv, d] = s.split('.'); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(iv) as BufferSource }, await aes(key), unb64u(d) as BufferSource)) }
export const hmac = async (key: string, body: ArrayBuffer | string, hash = 'SHA-256') => {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', k, typeof body === 'string' ? enc.encode(body) : body))
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export const totpSecret = () => [...crypto.getRandomValues(new Uint8Array(32))].map(b => B32[b & 31]).join('')
export const totpAt = async (sec: string, step: number) => {
  let bits = ''; for (const c of sec) bits += B32.indexOf(c).toString(2).padStart(5, '0')
  const key = Uint8Array.from(bits.match(/.{8}/g)!.map(b => parseInt(b, 2)))
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
  const m = new DataView(new ArrayBuffer(8)); m.setUint32(4, step)
  const d = new Uint8Array(await crypto.subtle.sign('HMAC', k, m.buffer)), o = d[19] & 15
  return String((((d[o] & 127) << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3]) % 1e6).padStart(6, '0')
}
/** Returns the matched time step (for replay protection) or 0. */
export const totpCheck = async (sec: string, code: string, last: number) => {
  const now = Math.floor(Date.now() / 30000)
  for (const s of [now, now - 1, now + 1]) if (s > last && same(await totpAt(sec, s), code)) return s
  return 0
}

export const now = () => new Date().toISOString()
export const today = (tz = 'Asia/Dhaka') => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
export const addDays = (d: string, n: number) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
/** Month arithmetic that keeps the original day, so 31 Jan -> 28 Feb -> 31 Mar. */
export const addMonths = (d: string, n: number, anchor = +d.slice(8)) => {
  const x = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1 + n, 1)), last = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate()
  x.setUTCDate(Math.min(anchor, last)); return x.toISOString().slice(0, 10)
}
export const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(+new Date(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s
export const days = (a: string, b: string) => Math.round((+new Date(b) - +new Date(a)) / 864e5)
export const fmtDay = (d: string | null | undefined, lang = 'en') => d ? new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(d.slice(0, 10) + 'T00:00:00Z')) : '—'
export const fmtTime = (iso: string, tz: string, lang = 'en') => new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: tz }).format(new Date(iso))

export const CUR: Record<string, string> = { BDT: '৳', USD: '$', EUR: '€', GBP: '£', INR: '₹', AUD: 'A$', CAD: 'C$', SGD: 'S$', AED: 'AED ', MYR: 'RM ', SAR: 'SAR ', QAR: 'QAR ' }
export const money = (n: number, cur: string) => (n < 0 ? '−' : '') + (CUR[cur] ?? cur + ' ') + new Intl.NumberFormat(cur === 'BDT' || cur === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: n % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(Math.abs(n) / 100)
export const minor = (v: unknown, name = 'Amount') => { const s = String(v ?? '').replace(/,/g, '').trim(); const n = s === '' ? 0 : Number(s); if (!Number.isFinite(n) || n < 0 || n > 1e10) throw new Oops(`${name} is not a valid number.`); return Math.round(n * 100) }
export const major = (n: number | null | undefined) => n ? String(n / 100) : ''

/** Digits with country code. Bangladeshi local numbers (01…) become 8801…. */
export const normPhone = (p: unknown) => { let d = String(p ?? '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (/^01\d{9}$/.test(d)) d = '88' + d; else if (/^1\d{9}$/.test(d)) d = '880' + d; return d.length >= 8 && d.length <= 15 ? d : '' }
export const isEmail = (s: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s) && s.length < 255
export const safeUrl = (s: unknown) => { let u = String(s ?? '').trim(); if (!u) return ''; if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u; try { const p = new URL(u); return p.protocol === 'https:' || p.protocol === 'http:' ? p.href : '' } catch { return '' } }
export const wa = (phone: string | null | undefined, text = '') => `https://wa.me/${normPhone(phone)}${text ? '?text=' + encodeURIComponent(text) : ''}`

export const csv = (rows: unknown[][]) => '\ufeff' + rows.map(r => r.map(v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }).join(',')).join('\r\n')
export const parseCsv = (t: string) => {
  t = t.replace(/^\ufeff/, ''); const rows: string[][] = []; let r: string[] = [], f = '', q = false
  const first = t.slice(0, t.indexOf('\n') + 1 || undefined), sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0]
  for (let i = 0; i < t.length; i++) { const c = t[i]
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c }
    else if (c === '"') q = true; else if (c === sep) { r.push(f); f = '' }
    else if (c === '\n') { r.push(f.replace(/\r$/, '')); rows.push(r); r = []; f = '' } else f += c }
  if (f || r.length) { r.push(f.replace(/\r$/, '')); rows.push(r) }
  return rows.filter(x => x.some(v => v.trim()))
}

export type Item = { d: string; q: number; p: number; t: number }
export const calc = (items: Item[], discount: number, type: string) => {
  const lines = items.map(i => Math.round(i.q * i.p)), subtotal = lines.reduce((a, b) => a + b, 0)
  const disc = Math.min(subtotal, type === 'percent' ? Math.round(subtotal * Math.min(discount, 100) / 100) : Math.round(discount * 100))
  const k = subtotal ? (subtotal - disc) / subtotal : 0
  const tax = Math.round(items.reduce((a, i, n) => a + lines[n] * k * i.t / 100, 0))
  return { subtotal, disc, tax, total: subtotal - disc + tax }
}
