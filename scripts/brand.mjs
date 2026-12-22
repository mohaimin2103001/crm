// Builds every logo file from brand/mark-trace.png. Run: node scripts/brand.mjs
import potrace from 'potrace'; import { chromium } from 'playwright-core'; import { writeFileSync } from 'node:fs'; import { promisify } from 'node:util'
const svg = await promisify(potrace.trace)('brand/mark-trace.png', { turdSize: 200, optTolerance: 0.6, color: 'currentColor' })
const d = svg.match(/ d="([^"]+)"/)[1].replace(/\d+\.\d+/g, n => String(Math.round(+n))), [, W, H] = svg.match(/viewBox="0 0 (\d+) (\d+)"/)
const mark = (fill, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${extra}><path fill="${fill}" fill-rule="evenodd" d="${d}"/></svg>`
writeFileSync('public/brand/mark.svg', mark('#000')); writeFileSync('public/brand/mark-white.svg', mark('#fff'))
const b = await chromium.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe' }), p = await b.newPage()
const shot = async (w, h, html, path) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>*{margin:0}body{width:${w}px;height:${h}px;background:#000;display:grid;place-items:center}</style>${html}`); return p.screenshot({ path }) }
for (const [n, s, k] of [['icon-512', 512, .58], ['icon-192', 192, .6], ['apple-icon', 180, .6]]) await shot(s, s, mark('#fff', `style="height:${s * k}px"`), `public/brand/${n}.png`)
await shot(1200, 630, mark('#fff', 'style="height:300px"'), 'public/brand/cover.png')
const ico = []; for (const s of [16, 32, 48]) ico.push([s, await shot(s, s, mark('#fff', `style="height:${s * .86}px"`))])
const hd = Buffer.alloc(6 + 16 * ico.length); hd.writeUInt16LE(1, 2); hd.writeUInt16LE(ico.length, 4); let o = hd.length
ico.forEach(([s, b2], i) => { const q = 6 + 16 * i; hd[q] = s; hd[q + 1] = s; hd.writeUInt16LE(1, q + 4); hd.writeUInt16LE(32, q + 6); hd.writeUInt32LE(b2.length, q + 8); hd.writeUInt32LE(o, q + 12); o += b2.length })
writeFileSync('public/favicon.ico', Buffer.concat([hd, ...ico.map(v => v[1])])); await b.close(); console.log('brand files written', svg.length)
