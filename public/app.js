'use strict'
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)]
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'), html = document.documentElement
  if (document.body.classList.contains('menu-open') && !e.target.closest('#side')) return document.body.classList.remove('menu-open')
  if (!b) return
  if ('menu' in b.dataset) document.body.classList.add('menu-open'), $('#side a').focus()
  else if ('themeToggle' in b.dataset) { const t = html.dataset.theme === 'dark' ? 'light' : 'dark'; html.dataset.theme = t; document.cookie = `theme=${t};path=/;max-age=31536000;samesite=lax` }
  else if ('back' in b.dataset) history.length > 1 ? history.back() : location.assign('/')
  else if ('print' in b.dataset) print()
  else if (b.dataset.copy) { e.preventDefault(); const old = b.textContent; navigator.clipboard.writeText(b.dataset.copy).then(() => { b.textContent = '✓'; setTimeout(() => b.textContent = old, 1500) }, () => { const i = b.parentElement.querySelector('input,textarea'); i && i.select() }) }
  else if (b.dataset.per) { const w = b.closest('[data-plans]'); $$('[data-per]', w).forEach(x => x.classList.toggle('on', x === b)); $$('[data-p]', w).forEach(x => x.hidden = x.dataset.p !== b.dataset.per); $$('a.bk', w).forEach(a => { if (a.pathname.includes('bkash')) { const u = new URL(a.href); u.searchParams.set('period', b.dataset.per); a.href = u } }) }
})
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.body.classList.remove('menu-open')
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.matches('[data-send]') && matchMedia('(hover:hover)').matches) { e.preventDefault(); e.target.form.requestSubmit() }
})
document.addEventListener('submit', e => {
  const f = e.target; if (f.dataset.confirm && !confirm(f.dataset.confirm)) return e.preventDefault()
  if (f.method === 'post') { if (f.dataset.busy) return e.preventDefault(); f.dataset.busy = 1; setTimeout(() => delete f.dataset.busy, 6000) }
})
addEventListener('pageshow', () => $$('form[data-busy]').forEach(f => delete f.dataset.busy))
document.addEventListener('change', e => {
  const s = e.target; if ('auto' in s.dataset) s.form.requestSubmit()
  if ('insert' in s.dataset && s.value) { const t = $('textarea', s.form); t.value = s.value; s.value = ''; t.focus() }
  if ('prod' in s.dataset && s.value) { const p = JSON.parse(s.value), l = s.closest('[data-line]'); $('[name="d[]"]', l).value = p.d; $('[name="p[]"]', l).value = p.p; $('[name="t[]"]', l).value = p.t; s.value = ''; total() }
})
// Quotation and invoice editor. The server recalculates everything; this is only a preview.
const doc = $('[data-doc]'), total = () => {
  const sym = JSON.parse(doc.dataset.doc), c = $('[data-cur]', doc).value, m = n => (sym[c] ?? c + ' ') + (n / 100).toLocaleString(c === 'BDT' || c === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: n % 100 ? 2 : 0, maximumFractionDigits: 2 })
  const ls = $$('[data-line]', doc).map(l => { const g = k => +$(`[name="${k}[]"]`, l).value || 0, a = Math.round(g('q') * Math.round(g('p') * 100)); $('output', l).textContent = m(a); return [a, g('t')] })
  const sub = ls.reduce((a, l) => a + l[0], 0), dv = +$('[name=discount]', doc).value || 0, disc = Math.min(sub, $('[name=discount_type]', doc).value === 'percent' ? Math.round(sub * Math.min(dv, 100) / 100) : Math.round(dv * 100)), k = sub ? (sub - disc) / sub : 0, tax = Math.round(ls.reduce((a, l) => a + l[0] * k * l[1] / 100, 0))
  for (const [n, v] of Object.entries({ sub, disc, tax, tot: sub - disc + tax })) $(`[data-o=${n}]`, doc).textContent = m(v)
}
if (doc) {
  doc.addEventListener('input', total); doc.addEventListener('change', total)
  doc.addEventListener('click', e => { const ls = $('[data-lines]', doc); if (e.target.closest('[data-add]')) { const n = ls.lastElementChild.cloneNode(true); $$('textarea', n).forEach(x => x.value = ''); $('[name="p[]"]', n).value = ''; $('[name="q[]"]', n).value = 1; ls.append(n); $('textarea', n).focus(); total() } const d = e.target.closest('[data-del]'); if (d) { if (ls.children.length > 1) d.closest('[data-line]').remove(); else $$('textarea,[name="p[]"]', ls).forEach(x => x.value = ''); total() } })
  total()
}
// Boards: drag on a computer, or use the select box on any device.
for (const b of $$('[data-board]')) {
  let el
  b.addEventListener('dragstart', e => { el = e.target.closest('article'); if (el) { el.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', el.dataset.id) } })
  b.addEventListener('dragend', () => { el && el.classList.remove('drag'); $$('.over', b).forEach(x => x.classList.remove('over')) })
  b.addEventListener('dragover', e => { const s = e.target.closest('section'); if (el && s) { e.preventDefault(); $$('.over', b).forEach(x => x !== s && x.classList.remove('over')); s.classList.add('over') } })
  b.addEventListener('drop', async e => { const s = e.target.closest('section'); if (!el || !s) return; e.preventDefault(); if (el.parentElement === s) return; const from = el.parentElement, a = el; s.append(a); const r = await fetch(b.dataset.board + a.dataset.id + '/stage', { method: 'POST', body: new URLSearchParams({ stage: s.dataset.stage }) }).catch(() => null); if (r && r.ok) location.reload(); else { from.append(a); alert(document.documentElement.lang === 'bn' ? 'সরানো যায়নি। আবার চেষ্টা করুন।' : 'Could not move it. Please try again.') } })
}
// Live chat: checks for new messages while the tab is visible.
const ms = $('[data-poll]')
if (ms) { ms.scrollTop = ms.scrollHeight; setInterval(async () => { if (document.hidden) return; const r = await fetch(ms.dataset.poll).catch(() => null); if (!r || !r.ok || r.redirected) return; const t = await r.text(), box = document.createElement('ol'); box.innerHTML = t; if (box.children.length !== ms.children.length || box.textContent !== ms.textContent) { const end = ms.scrollHeight - ms.scrollTop - ms.clientHeight < 80; ms.innerHTML = t; if (end) ms.scrollTop = ms.scrollHeight } }, 5000) }
