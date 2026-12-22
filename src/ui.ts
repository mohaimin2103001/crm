import { h, raw, Raw, getFlash } from './uih'
import type { X, Area } from './ctx'
export { h, raw, Raw }

const I: Record<string, string> = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  pipe: 'M4 4h4v16H4zM10 4h4v11h-4zM16 4h4v7h-4z', check: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9', folder: 'M3 6a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  quote: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3', invoice: 'M6 2h9l4 4v16H6zM14 2v5h5M9 12h7M9 16h7', repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3', box: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
  in: 'M12 3v14M6 11l6 6 6-6M4 21h16', out: 'M12 21V7M6 13l6-6 6 6M4 3h16', chart: 'M4 20V4M4 20h16M8 16l4-5 3 3 5-7', chat: 'M21 12a8 8 0 0 1-8 8H8l-5 2 1.6-4.4A8 8 0 1 1 21 12z', horn: 'M3 10v4h4l7 5V5L7 10zM18 8.5a5 5 0 0 1 0 7',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8', bolt: 'M13 2 4 14h7l-1 8 9-12h-7z', globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', plug: 'M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19 12l2-1-1-3-2 .3-1.4-1.4L17 4l-3-1-1 2h-2l-1-2-3 1 .4 2.9L6 8.300 4 8l-1 3 2 1v1l-2 1 1 3 2-.3 1.400 1.400L7 20l3 1 1-2h2l1 2 3-1-.4-2.900 1.400-1.400L20 17l1-3-2-1z', card: 'M3 5h18v14H3zM3 10h18', help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9.500 9a2.500 2.500 0 1 1 3.500 2.300c-.8.4-1 .9-1 1.700M12 16.500v.1', life: 'M4 5h16v11H9l-5 4z', log: 'M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1',
  bell: 'M18 9a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7M10 20a2 2 0 0 0 4 0', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2', alert: 'M12 3 2 20h20zM12 10v4M12 17v.1', shield: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z', moon: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z', menu: 'M4 7h16M4 12h16M4 17h16',
}
export const icon = (n: string) => raw(`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n] ?? I.box}"/></svg>`)
export const mark = raw('<img class="mark" src="/brand/mark.svg" alt="" width="26" height="31">')

const NAV: [string, string, string, string, Area][] = [
  ['/app', 'Dashboard', 'home', '#e8643f', 'any'], ['/app/clients', 'Clients & leads', 'users', '#7c4dff', 'sales'], ['/app/inbox', 'WhatsApp inbox', 'chat', '#12a150', 'sales'], ['/app/deals', 'Pipeline', 'pipe', '#2f7df6', 'sales'], ['/app/tasks', 'Tasks', 'check', '#0fa3a3', 'any'], ['/app/projects', 'Projects', 'folder', '#e0457b', 'projects'],
  ['', 'Sales', '', '', 'money'], ['/app/quotes', 'Quotations', 'quote', '#5b5bf0', 'money'], ['/app/invoices', 'Invoices', 'invoice', '#e8643f', 'money'], ['/app/recurring', 'Recurring', 'repeat', '#1593c9', 'money'], ['/app/products', 'Products & services', 'box', '#c98a12', 'money'], ['/app/income', 'Income', 'in', '#12a150', 'money'], ['/app/expenses', 'Expenses', 'out', '#e0457b', 'money'], ['/app/reports', 'Reports', 'chart', '#0fa3a3', 'admin'],
  ['', 'Grow', '', '', 'admin'], ['/app/ads', 'Facebook ads', 'target', '#2f7df6', 'admin'], ['/app/marketing', 'Marketing', 'horn', '#e0457b', 'admin'], ['/app/automation', 'Auto replies', 'bolt', '#c98a12', 'admin'], ['/app/lead-form', 'Website lead form', 'globe', '#1593c9', 'admin'],
  ['', 'Workspace', '', '', 'any'], ['/app/integrations', 'Integrations', 'plug', '#7c4dff', 'admin'], ['/app/settings', 'Settings', 'gear', '#6b7280', 'any'], ['/app/team', 'Team & roles', 'users', '#0fa3a3', 'admin'], ['/app/activity', 'Activity log', 'log', '#6b7280', 'admin'], ['/app/billing', 'Billing', 'card', '#e8643f', 'owner'], ['/app/support', 'Support', 'life', '#2f7df6', 'any'], ['/help', 'Help & guides', 'help', '#6b7280', 'any'],
]
const head = (x: X, title: string, extra: unknown = '') => h`<!doctype html><html lang="${x.lang}" data-theme="${x.theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · AutoNovaQ CRM</title>
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" href="/brand/icon-192.png"><link rel="apple-touch-icon" href="/brand/apple-icon.png"><link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#000000">
<link rel="preload" href="/fonts/geist-latin.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/app.css?v=1">${extra}<script src="/app.js?v=1" defer></script></head>`
const langSwitch = (x: X) => h`<span class="seg"><a href="/lang/en?back=${encodeURIComponent(x.path)}" class="${x.lang === 'en' ? 'on' : ''}" lang="en">EN</a><a href="/lang/bn?back=${encodeURIComponent(x.path)}" class="${x.lang === 'bn' ? 'on' : ''}" lang="bn">বাং</a></span>`
const themeBtn = (x: X) => h`<button class="icon-btn" data-theme-toggle aria-label="${x.t('Switch light or dark mode')}">${icon('moon')}</button>`

export type PageOpt = { title: string; body: unknown; actions?: unknown; narrow?: boolean; status?: number; sub?: unknown }
/** Signed-in application shell. */
export function page(x: X, o: PageOpt) {
  const flash = getFlash(x), t = x.t
  const active = (u: string) => u === '/app' ? x.path === '/app' : x.path === u || x.path.startsWith(u + '/')
  const nav = NAV.filter(n => x.can(n[4]))
  return x.html(h`${head(x, o.title)}<body class="app"><a class="skip" href="#main">${t('Skip to content')}</a>
<aside id="side"><a class="logo" href="/app">${mark}<b>AutoNovaQ</b><small>CRM</small></a>
<a class="who" href="/app/settings"><i>${x.W.name.slice(0, 1).toUpperCase()}</i><span><b>${x.W.name}</b><small>${x.U.name}</small></span></a>
<nav aria-label="${t('Main menu')}">${nav.map(([u, l, ic, col]) => u ? h`<a href="${u}" class="${active(u) ? 'on' : ''}" ${active(u) ? raw('aria-current="page"') : ''} style="--c:${col}"><i>${icon(ic)}</i>${t(l)}</a>` : h`<h6>${t(l)}</h6>`)}
${x.U.is_admin ? h`<h6>AutoNovaQ</h6><a href="/admin" style="--c:#000"><i>${icon('shield')}</i>${t('Platform admin')}</a>` : ''}</nav>
<div class="side-foot">${langSwitch(x)}${themeBtn(x)}<form method="post" action="/logout"><button class="link">${t('Log out')}</button></form></div></aside>
<div class="col"><header class="top"><button class="icon-btn burger" data-menu aria-label="${t('Menu')}" aria-controls="side">${icon('menu')}</button><div><h1>${o.title}</h1>${o.sub ? h`<p>${o.sub}</p>` : ''}</div><div class="actions">${o.actions}</div></header>
<main id="main" class="${o.narrow ? 'narrow' : ''}">${flash ? h`<div class="flash" role="status">${t(flash)}</div>` : ''}${o.body}</main></div></body></html>`, o.status)
}
/** Public site shell. */
export function site(x: X, o: { title: string; body: unknown; desc?: string; bare?: boolean; status?: number; cls?: string; plain?: boolean }) {
  const t = x.t, flash = getFlash(x)
  const meta = h`<meta name="description" content="${o.desc ?? t('Leads, WhatsApp, quotations, invoices and Facebook ad results in one calm place.')}"><meta property="og:title" content="${o.title}"><meta property="og:image" content="${x.origin}/brand/cover.png">`
  return x.html(h`${head(x, o.title, meta)}<body class="site ${o.cls ?? ''}">${o.plain ? '' : h`<header class="pill"><a class="logo" href="/">${mark}<b>AutoNovaQ</b><small>CRM</small></a><nav aria-label="${t('Main menu')}"><a href="/features">${t('Features')}</a><a href="/pricing">${t('Pricing')}</a><a href="/help">${t('Help')}</a><a href="/contact">${t('Contact')}</a></nav><div class="actions">${langSwitch(x)}${themeBtn(x)}${x.u ? h`<a class="btn pri" href="/app">${t('Dashboard')}</a>` : h`<a class="btn ghost hide-s" href="/login">${t('Log in')}</a><a class="btn pri" href="/signup">${t('Start free')}</a>`}</div></header>`}
<main id="main">${flash ? h`<div class="flash" role="status">${t(flash)}</div>` : ''}${o.body}</main>
${o.bare || o.plain ? '' : h`<footer class="foot"><div><a class="logo" href="/">${mark}<b>AutoNovaQ</b><small>CRM</small></a><p>${t('Made in Bangladesh, built on Cloudflare’s edge.')}</p></div><nav><h6>${t('Product')}</h6><a href="/features">${t('Features')}</a><a href="/pricing">${t('Pricing')}</a><a href="/help">${t('Help')}</a></nav><nav><h6>${t('Company')}</h6><a href="https://autonovaq.com">autonovaq.com</a><a href="/contact">${t('Contact')}</a><a href="/privacy">${t('Privacy')}</a><a href="/terms">${t('Terms')}</a></nav></footer>`}</body></html>`, o.status)
}

type FO = { v?: unknown; type?: string; req?: boolean; opts?: [string, string][]; ph?: string; hint?: unknown; rows?: number; step?: string; min?: string; max?: string; list?: string[]; attr?: string; wide?: boolean }
let n = 0
export function f(x: X, name: string, label: string, o: FO = {}) {
  const i = `f${++n % 1e6}-${name.replace(/\W/g, '')}`, a = raw(`${o.req ? ' required' : ''}${o.hint ? ` aria-describedby="${i}h"` : ''} ${o.attr ?? ''}`), v = o.v ?? ''
  const c = o.opts ? h`<select id="${i}" name="${name}"${a}>${o.opts.map(([k, l]) => h`<option value="${k}" ${String(v) === k ? raw('selected') : ''}>${l}</option>`)}</select>`
    : o.type === 'textarea' ? h`<textarea id="${i}" name="${name}" rows="${o.rows ?? 3}" placeholder="${o.ph ?? ''}"${a}>${v}</textarea>`
    : h`<input id="${i}" name="${name}" type="${o.type ?? 'text'}" value="${v}" placeholder="${o.ph ?? ''}" ${o.step ? raw(`step="${o.step}"`) : ''} ${o.min ? raw(`min="${o.min}"`) : ''} ${o.max ? raw(`max="${o.max}"`) : ''} ${o.list ? raw(`list="${i}l"`) : ''}${a}>${o.list ? h`<datalist id="${i}l">${o.list.map(s => h`<option value="${s}">`)}</datalist>` : ''}`
  return h`<div class="f ${o.wide ? 'wide' : ''}"><label for="${i}">${x.t(label)}${o.req ? raw(' <em>*</em>') : ''}</label>${c}${o.hint ? h`<small id="${i}h">${o.hint}</small>` : ''}</div>`
}
export const tick = (x: X, name: string, label: string, on: unknown, hint?: unknown, val = '1') => h`<label class="tick"><input type="checkbox" name="${name}" value="${val}" ${on ? raw('checked') : ''}><span>${x.t(label)}${hint ? h`<small>${hint}</small>` : ''}</span></label>`
export const post = (x: X, action: string, label: string, o: { cls?: string; hid?: Record<string, unknown>; ask?: string } = {}) => h`<form method="post" action="${action}" class="inl" ${o.ask ? raw('data-confirm="') : ''}${o.ask ? x.t(o.ask) : ''}${o.ask ? raw('"') : ''}>${Object.entries(o.hid ?? {}).map(([k, v]) => h`<input type="hidden" name="${k}" value="${v}">`)}<button class="btn ${o.cls ?? ''}">${x.t(label)}</button></form>`
export const a = (href: string, label: unknown, cls = '') => h`<a class="btn ${cls}" href="${href}">${label}</a>`
export const card = (title: unknown, body: unknown, link?: unknown, cls = '') => h`<section class="card ${cls}">${title ? h`<header><h2>${title}</h2>${link}</header>` : ''}${body}</section>`
export const table = (heads: unknown[], rows: unknown[][], cls = '') => h`<div class="tw"><table class="${cls}"><thead><tr>${heads.map(x => h`<th>${x}</th>`)}</tr></thead><tbody>${rows.map(r => h`<tr>${r.map((c, i) => h`<td data-l="${heads[i] instanceof Raw ? '' : heads[i]}">${c}</td>`)}</tr>`)}</tbody></table></div>`
export const empty = (ic: string, title: string, text: string, act?: unknown) => h`<div class="empty"><i>${icon(ic)}</i><h2>${title}</h2><p>${text}</p>${act}</div>`
export const kpi = (href: string, ic: string, col: string, val: unknown, label: string) => h`<a class="kpi" href="${href}" style="--c:${col}"><i>${icon(ic)}</i><span><b>${val}</b><small>${label}</small></span></a>`
const TONE: Record<string, string> = { paid: 'ok', accepted: 'ok', won: 'ok', active: 'ok', done: 'ok', approved: 'ok', customer: 'ok', delivered: 'ok', read: 'ok', sent: 'info', partial: 'warn', pending: 'warn', review: 'warn', lead: 'info', open: 'info', overdue: 'bad', declined: 'bad', lost: 'bad', failed: 'bad', rejected: 'bad', high: 'bad', void: '', draft: '' }
export const LABEL: Record<string, string> = { partial: 'Partially paid', converted: 'Invoiced', todo: 'To do', doing: 'In progress', review: 'Client approval', manual: 'Manual entry', facebook: 'Facebook', whatsapp: 'WhatsApp', whatsapp_ad: 'WhatsApp ad', walkin: 'Walk-in', phone: 'Phone call', website: 'Website', referral: 'Referral', other: 'Other' }
export const label = (x: X, s: string) => x.t(LABEL[s] ?? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' '))
export const badge = (x: X, s: string) => h`<span class="badge ${TONE[s] ?? ''}">${label(x, s)}</span>`
export const tabs = (x: X, items: [string, string, boolean][]) => h`<div class="tabs">${items.map(([u, l, on]) => h`<a href="${u}" class="${on ? 'on' : ''}">${x.t(l)}</a>`)}</div>`
export const pager = (x: X, pg: number, more: boolean) => { const u = (p: number) => { const q = new URLSearchParams(x.c.req.query() as Record<string, string>); q.set('page', String(p)); return '?' + q }; return pg > 1 || more ? h`<div class="pager">${pg > 1 ? a(u(pg - 1), x.t('Previous')) : ''}${more ? a(u(pg + 1), x.t('Next')) : ''}</div>` : '' }
