import { h, raw, Raw } from './lib'
import { getCookie, type X } from './ctx'
export { h, raw, Raw }
export const getFlash = (x: X) => { const v = getCookie(x.c, 'flash'); if (v) x.c.header('Set-Cookie', 'flash=; Path=/; Max-Age=0', { append: true }); return v }
