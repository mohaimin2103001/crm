// Lists user-facing strings that have no Bangla yet. Run: npm run i18n
import ts from 'ts-api'; import { readFileSync, readdirSync } from 'node:fs'
const files = [...readdirSync('src').filter(f => !/^(bn|i18n)\.ts$/.test(f)).map(f => 'src/' + f), ...readdirSync('src/routes').map(f => 'src/routes/' + f)].filter(f => f.endsWith('.ts')), S = new Set(), add = n => { if (!n) return; if (ts.isStringLiteralLike(n)) S.add(n.text); else if (ts.isConditionalExpression(n)) { add(n.whenTrue); add(n.whenFalse) } else if (ts.isBinaryExpression(n)) { add(n.left); add(n.right) } else if (ts.isParenthesizedExpression(n)) add(n.expression) }
const label = s => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' '), LAB = readFileSync('src/ui.ts', 'utf8').match(/LABEL: Record<string, string> = \{([^}]+)\}/)[1], L = Object.fromEntries([...LAB.matchAll(/(\w+): '([^']+)'/g)].map(m => [m[1], m[2]]))
for (const k of 'lead customer inactive new contacted qualified proposal won lost todo doing review approved done draft sent partial paid void accepted declined converted overdue pending rejected active paused off open closed low normal high call whatsapp meeting email note deal quote invoice payment portal manual facebook whatsapp_ad website referral phone walkin other delivered read failed sending busy owner admin member viewer'.split(' ')) S.add(L[k] ?? label(k))
for (const f of files) {
  const src = ts.createSourceFile(f, readFileSync(f, 'utf8'), 99, true)
  const arr = n => { if (ts.isStringLiteralLike(n)) { if (/^[A-Z“1-9].*[a-z]/.test(n.text)) S.add(n.text) } else ts.forEachChild(n, arr) }
  const go = n => {
    if (ts.isCallExpression(n)) { const e = n.expression, name = ts.isPropertyAccessExpression(e) ? e.name.text : e.getText(src), a = n.arguments
      if (name === 't') add(a[0]); if (name === 'tr') add(a[1]); if (name === 'need') add(a[1]); if (name === 'go') add(a[1]); if (name === 'num') add(a[1])
      if ((name === 'f' || name === 'tick' || name === 'sec' || name === 'post') && a.length > 2) { add(a[2]); if (name === 'post') a[3]?.properties?.forEach(p => p.name?.getText(src) === 'ask' && add(p.initializer)) }
      if (name === 'legal') { add(a[1]); arr(a[2]) } if (name === 'tabs') arr(a[1]); if (name === 'use') add(a[0]); if (name === 'dl1') add(a[0]); if (name === 'audit') add(a[0]); if (name === 'people' || name === 'src' || name === 'contactOpts') add(a[1]) }
    if (ts.isNewExpression(n) && n.expression.getText(src) === 'Oops') add(n.arguments[0])
    if (ts.isVariableDeclaration(n) && /^(FEATS|STEPS|FAQ|NAV|GUIDES|AR|BILL|CAT|FR|METHODS|steps|T|G|LABEL)$/.test(n.name.getText(src)) && n.initializer) arr(n.initializer)
    if (ts.isPropertyAssignment(n) && ['for', 'feats'].includes(n.name.getText(src)) && f.endsWith('plans.ts')) arr(n.initializer)
    ts.forEachChild(n, go)
  }
  go(src)
}
for (const s of ['Invoice prefix', 'Quotation prefix', 'Receipt prefix', 'Next invoice number', 'Next quotation number', 'Next receipt number', 'Last 7 days', 'Last 30 days', 'Last 90 days', 'Personal', 'Agent', 'Merchant', 'Question', 'Problem', 'Idea', 'This month', 'Last month', 'This year', 'Custom dates', 'Something needs attention', 'Not found']) S.add(s)
const bn = readFileSync('src/bn.ts', 'utf8'), D = new Function('return ' + bn.slice(bn.indexOf('= {') + 2).trim().replace(/;$/, ''))(), all = [...S].filter(s => s && /[a-z]/.test(s) && !/^(https?:|\/|SELECT|UPDATE)/.test(s))
const miss = all.filter(s => !D[s] && !/^(WhatsApp|Facebook|Messenger|Brevo|bKash|Nagad|Rocket|TrxID|English|m\.me.*|SKU|Pro|Business|Enterprise)$/.test(s)), bad = Object.entries(D).filter(([k, v]) => (k.match(/\{\w+\}/g) ?? []).sort().join() !== (v.match(/\{\w+\}/g) ?? []).sort().join()).map(([k]) => k)
if (process.argv[2] === '--json') console.log(JSON.stringify(miss)); else { console.log(`${all.length} strings, ${miss.length} without Bangla, ${bad.length} with wrong placeholders`); [...miss, ...bad].forEach(s => console.log('  ' + s)) } process.exit(process.argv[2] !== '--json' && (miss.length || bad.length) ? 1 : 0)
