import { Hono } from 'hono'
import { platform, setCookie, type Env, type Vars, type X } from '../ctx'
import { Oops, money, wa } from '../lib'
import { h, site, icon, a, badge } from '../ui'
import { PLANS } from '../plans'
import { GUIDES } from '../guides'
const r = new Hono<{ Bindings: Env; Variables: Vars }>()
export default r

r.get('/lang/:l', c => { const x = c.get('x'), b = x.q('back'); setCookie(x, 'lang', x.p('l') === 'bn' ? 'bn' : 'en'); return c.redirect(/^\/(?![\/\\])/.test(b) ? b : '/', 302) })

const FEATS: [string, string, string, string][] = [
  ['target', '#2f7df6', 'Leads from Facebook, by themselves', 'Lead forms and click-to-WhatsApp ads land in one list, with the ad’s name on every lead.'],
  ['chat', '#12a150', 'One WhatsApp, the whole team', 'A shared inbox with owners, quick replies and a clock that shows who is still waiting.'],
  ['pipe', '#7c4dff', 'A pipeline you can see', 'Drag a deal from New to Won. Know your win rate and what is worth chasing.'],
  ['bell', '#c98a12', 'No follow-up forgotten', 'Set a date on any lead. On that day it is waiting on your dashboard.'],
  ['quote', '#5b5bf0', 'Quotation to invoice, one click', 'Clients accept online without a login. The invoice writes itself.'],
  ['card', '#e8643f', 'Paid by bKash, matched to the invoice', 'Clients see your bKash number and send the TrxID. You confirm, the receipt is ready.'],
  ['chart', '#0fa3a3', 'The ad that made real money', 'See spend next to money collected, ad by ad. Not just clicks and likes.'],
  ['folder', '#e0457b', 'Projects clients can approve', 'A board for your team, a private page for your client, and approval in one tap.'],
  ['out', '#1593c9', 'True profit, every month', 'Income, expenses and profit together. Private entries stay with the owner.'],
]
const STEPS: [string, string][] = [['Capture', 'Every ad, form and chat becomes a lead with its source.'], ['Reply', 'Answer on WhatsApp first, while the customer is still looking.'], ['Quote', 'Send a clean quotation in Bangla or English and get a yes online.'], ['Collect', 'Invoice, remind, confirm the bKash payment and see the profit.']]
const FAQ: [string, string][] = [
  ['How do I buy a plan?', 'Message us on WhatsApp or Messenger and tell us the plan you want. You can also pay by bKash and send the TrxID from Billing. We confirm it by hand.'],
  ['Do you store my card?', 'No. There is no card payment on this site.'],
  ['Does it use the official WhatsApp API?', 'Yes. You connect your own WhatsApp Business number through Meta’s Cloud API. Meta bills you directly for messages.'],
  ['Can I use it in Bangla?', 'Yes. The app, the invoices and the guides all work in Bangla and English.'],
  ['What happens if my plan ends?', 'Your workspace moves to Free and all your data stays.'],
  ['Can I limit what my team sees?', 'Yes. Choose sales, money or projects for each person.'],
]
const mock = (x: X) => { const t = x.t; return h`<div class="mock" aria-hidden="true"><div class="bar"><i></i><i></i><i></i><span>crm.autonovaq.com</span></div><div class="mk"><div class="rail">${['home', 'users', 'chat', 'pipe', 'invoice'].map((k, i) => h`<i class="${i ? '' : 'on'}">${icon(k)}</i>`)}</div><div><div class="mkp"><p><small>${t('Collected')}</small><b>৳1,84,200</b></p><p><small>${t('New leads')}</small><b>64</b></p><p><small>${t('Waiting for reply')}</small><b class="sig">3</b></p></div><div class="bars">${[38, 52, 45, 61, 55, 78, 70, 96].map((v, i) => h`<i style="height:${v}%" class="${i === 7 ? 'on' : ''}"></i>`)}</div><ul><li><span>INV-1042 · Rongdhonu</span><b>৳12,500</b>${badge(x, 'paid')}</li><li><span>QUO-1019 · Nodi Agro</span><b>৳48,000</b>${badge(x, 'accepted')}</li><li><span>INV-1039 · Shapla</span><b>৳7,250</b>${badge(x, 'overdue')}</li></ul></div></div><div class="float chatb"><small>WhatsApp · ${t('from an ad')}</small><p>দাম কত ভাই? ডেলিভারি কবে?</p></div><div class="float paid"><small>bKash · TrxID</small><b>৳12,500</b><span>${t('Matched to the invoice')}</span></div></div><p class="mut center small">${t('Sample data shown')}</p>` }

export async function planCards(x: X, inApp = false) {
  const t = x.t, p = await platform(x.db)
  return h`<div class="plans" data-plans><div class="seg big" role="group"><button type="button" class="on" data-per="month">${t('Monthly')}</button><button type="button" data-per="year">${t('Yearly, 2 months free')}</button></div><div class="grid4">${Object.values(PLANS).map(pl => {
    const msg = `Hi AutoNovaQ, I want the ${pl.name} plan of AutoNovaQ CRM.${x.ws ? ` Workspace: ${x.ws.name}` : ''}`, cur = inApp && x.plan.key === pl.key
    return h`<article class="plan ${pl.key === 'pro' ? 'hot' : ''}">${pl.key === 'pro' ? h`<span class="badge warn">${t('Most popular')}</span>` : ''}<h3>${pl.name}</h3><p>${t(pl.for)}</p>${pl.key === 'enterprise' ? h`<div class="price"><b>${t('Custom')}</b></div>` : pl.key === 'free' ? h`<div class="price"><b>৳0</b></div>` : h`<div class="price" data-p="month"><b>${money(pl.month * 100, 'BDT')}</b> / ${t('month')}</div><div class="price" data-p="year" hidden><b>${money(pl.year * 100, 'BDT')}</b> / ${t('year')}</div>`}<ul>${pl.feats.map(v => h`<li>${t(v)}</li>`)}</ul>${cur ? h`<span class="btn off">${t('Your plan')}</span>` : pl.key === 'free' ? (inApp ? '' : a('/signup', t('Start free'), 'big')) : h`<a class="btn wa big" target="_blank" rel="noopener" href="${wa(p.whatsapp, msg)}">${t('Get it on WhatsApp')}</a><a class="btn big" target="_blank" rel="noopener" href="https://m.me/${p.messenger}">${t('Ask on Messenger')}</a>${pl.key !== 'enterprise' ? h`<a class="btn bk big" href="${x.u ? '/app/billing/bkash?plan=' + pl.key : '/signup'}">${t('Pay with bKash')}</a>` : ''}`}</article>` })}</div></div>`
}
r.get('/', async c => { const x = c.get('x'), t = x.t; return site(x, { title: t('Every lead, chat and invoice in one place'), body: h`
<section class="hero"><div><span class="eyebrow">${t('Official WhatsApp API · Made in Bangladesh')}</span><h1>${t('Put your sales on autopilot')}</h1><p class="lead">${t('Facebook leads, WhatsApp chats, quotations, invoices and bKash payments. One calm place, ready in about ten minutes.')}</p><p class="cta">${a(x.u ? '/app' : '/signup', x.u ? t('Open dashboard') : t('Start free, no card needed'), 'pri big')}${a('/pricing', t('See plans'), 'big')}</p><ul class="ticks"><li>${t('Free plan')}</li><li>${t('Bangla and English')}</li><li>${t('No card on file, ever')}</li></ul></div><div>${mock(x)}</div></section>
<section class="sec"><h2>${t('Your whole sales day, seen from one screen')}</h2><p class="lead">${t('Everything a small team needs to win the customer, and nothing it has to learn twice.')}</p><div class="grid3">${FEATS.map(([i, col, a1, b]) => h`<article class="feat" style="--c:${col}"><i>${icon(i)}</i><h3>${t(a1)}</h3><p>${t(b)}</p></article>`)}</div></section>
<section class="sec tint"><h2>${t('From the first “dam koto?” to money in hand')}</h2><ol class="flow">${STEPS.map(([a1, b]) => h`<li><h3>${t(a1)}</h3><p>${t(b)}</p></li>`)}</ol></section>
<section class="sec"><h2>${t('Pick a plan by talking to a person')}</h2><p class="lead">${t('Message us on WhatsApp or Messenger, or pay by bKash. No card, no automatic charge.')}</p>${await planCards(x)}</section>
<section class="sec faq"><h2>${t('Questions, answered')}</h2>${FAQ.map(([q, v]) => h`<details><summary>${t(q)}</summary><p>${t(v)}</p></details>`)}</section>
<section class="band"><h2>${t('The next lead could be yours to answer first')}</h2><p>${a('/signup', t('Start free'), 'pri big')}${a('/contact', t('Talk to us'), 'big')}</p></section>` }) })
r.get('/features', c => { const x = c.get('x'), t = x.t; return site(x, { title: t('Features'), body: h`<section class="sec first"><h1>${t('Everything AutoNovaQ CRM does')}</h1><p class="lead">${t('Each part talks to the others, so you type things once.')}</p><div class="grid3">${FEATS.map(([i, col, a1, b]) => h`<article class="feat" style="--c:${col}"><i>${icon(i)}</i><h2>${t(a1)}</h2><p>${t(b)}</p></article>`)}</div></section>` }) })
r.get('/pricing', async c => { const x = c.get('x'), t = x.t; return site(x, { title: t('Pricing'), body: h`<section class="sec first"><h1>${t('Simple plans, bought from a person')}</h1><p class="lead">${t('Message us on WhatsApp or Messenger, or pay by bKash. No card, no automatic charge.')}</p>${await planCards(x)}</section><section class="sec faq">${FAQ.slice(0, 5).map(([q, v]) => h`<details><summary>${t(q)}</summary><p>${t(v)}</p></details>`)}</section>` }) })
r.get('/contact', async c => { const x = c.get('x'), t = x.t, p = await platform(x.db); return site(x, { title: t('Contact'), body: h`<section class="sec first narrow"><h1>${t('Talk to a person')}</h1><p class="lead">${t('Plans, setup or a problem: message us and we reply within a few working hours.')}</p><div class="grid2"><article class="feat" style="--c:#12a150"><i>${icon('chat')}</i><h2>WhatsApp</h2><p>+${p.whatsapp}</p>${a(wa(p.whatsapp, 'Hi AutoNovaQ, I have a question about the CRM.'), t('Open WhatsApp'), 'wa big')}</article><article class="feat" style="--c:#2f7df6"><i>${icon('life')}</i><h2>Messenger</h2><p>facebook.com/${p.messenger}</p>${a('https://m.me/' + p.messenger, t('Open Messenger'), 'pri big')}</article></div></section>` }) })
r.get('/help', c => { const x = c.get('x'), t = x.t; return site(x, { title: t('Help & guides'), body: h`<section class="sec first narrow"><h1>${t('Help & guides')}</h1><p class="lead">${t('Short steps for every part of the CRM.')}</p><div class="guides">${GUIDES.map(g => h`<a href="/help/${g.key}"><i>${icon(g.icon)}</i><b>${t(g.title)}</b><span>${t(g.intro)}</span></a>`)}</div></section>` }) })
r.get('/help/:k', c => { const x = c.get('x'), t = x.t, g = GUIDES.find(v => v.key === x.p('k')); if (!g) throw new Oops('That page does not exist.', 404); return site(x, { title: t(g.title), body: h`<article class="sec first narrow prose"><p><a href="/help">${t('Help & guides')}</a></p><h1>${t(g.title)}</h1><p class="lead">${t(g.intro)}</p><ol class="steps">${g.steps.map(s => h`<li>${t(s)}</li>`)}</ol>${g.note ? h`<p class="note">${t(g.note)}</p>` : ''}<p>${a('/contact', t('Still stuck? Talk to us'))}</p></article>` }) })
const legal = (x: X, title: string, ps: [string, string][]) => site(x, { title: x.t(title), body: h`<article class="sec first narrow prose"><h1>${x.t(title)}</h1><p class="mut">${x.t('Last updated 23 December 2026')}</p>${ps.map(([a1, b]) => h`<h2>${x.t(a1)}</h2><p>${x.t(b)}</p>`)}</article>` })
r.get('/privacy', c => legal(c.get('x'), 'Privacy', [
  ['What we store', 'Your name, email and hashed password, and the business records you enter: contacts, chats, quotations, invoices, payments and projects.'],
  ['Who can see it', 'Only members of your workspace. AutoNovaQ’s admin can see workspace names, plans and support tickets, not your contacts or invoices.'],
  ['WhatsApp and Facebook data', 'If you connect Meta, we receive messages, leads and ad results for your own accounts to show them to you. Access keys are encrypted. We do not sell or share this data.'],
  ['Where it is kept', 'On Cloudflare’s network. Connections are encrypted.'],
  ['Deleting your data', 'The owner can delete the workspace in Settings at any time. This removes its records at once. To ask for help with deletion, message us on WhatsApp.'],
  ['Cookies', 'We use cookies only for login, language and light or dark mode. There are no advertising cookies.']]))
r.get('/terms', c => legal(c.get('x'), 'Terms', [
  ['Using the service', 'Use AutoNovaQ CRM for lawful business only. You are responsible for the records you add and the people you invite.'],
  ['Messaging people', 'Send marketing only to people who agreed to receive it, and follow WhatsApp’s business rules. We may pause accounts that send spam.'],
  ['Plans and payment', 'Plans are activated by hand after payment is confirmed. They do not renew by themselves. When a plan ends, the workspace moves to Free and data is kept.'],
  ['Your data', 'Your data belongs to you. You can export or delete it.'],
  ['Limits', 'We work hard to keep the service running, but we cannot promise it will never stop. Keep your own copy of important records.']]))
r.get('/manifest.webmanifest', c => { c.header('Cache-Control', 'public,max-age=3600'); return c.json({ name: 'AutoNovaQ CRM', short_name: 'AutoNovaQ', start_url: '/app', display: 'standalone', background_color: '#000000', theme_color: '#000000', icons: [{ src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }) })
