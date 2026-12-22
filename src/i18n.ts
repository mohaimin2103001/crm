import { BN } from './bn'
export type Lang = 'en' | 'bn'
/** English text is the key. Missing Bangla falls back to English; `npm run i18n` lists what is missing. */
export const tr = (lang: Lang, s: string, v?: Record<string, any>) => { const o = (lang === 'bn' && BN[s]) || s; return v ? o.replace(/\{(\w+)\}/g, (m, k) => k in v ? String(v[k]) : m) : o }
