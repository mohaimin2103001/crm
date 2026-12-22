import { Hono } from 'hono'
import { A, limit, ip, signIn, setCookie, getCookie, type Env, type Vars, type X } from '../ctx'
import { Oops, checkPw, hashPw, hmac, id, isEmail, now, open, same, secret, sha, totpCheck } from '../lib'
import { h, site, f } from '../ui'
const r = new Hono<{ Bindings: Env; Variables: Vars }>()
export default r

const box = (x: X, title: string, sub: string, body: unknown) => site(x, { title, plain: true, cls: 'auth', body: h`<div class="split"><div class="cover" role="img" aria-label="AutoNovaQ"></div><section><a class="logo" href="/"><img class="mark" src="/brand/mark.svg" alt="" width="26" height="31"><b>AutoNovaQ</b><small>CRM</small></a><h1>${title}</h1><p>${sub}</p>${body}</section></div>` })
const pwRule = (p: string) => { if (p.length < 10) throw new Oops('Use a password with at least 10 characters.'); if (p.length > 200) throw new Oops('That password is too long.') }
const DUMMY = 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'

export async function newWorkspace(x: X, uid: string, name: string) {
  const w = id()
  await x.env.DB.batch([
    x.db.stmtIns('workspaces', { id: w, name: name.slice(0, 80), form_key: id(), created: now() }),
    x.db.stmtIns('members', { ws: w, uid, role: 'owner', access: 'sales,money,projects', created: now() }),
    x.db.stmtIns('integrations', { ws: w, verify_token: secret() }),
  ])
  return w
}
r.get('/signup', c => { const x = c.get('x'), t = x.t; if (x.u) return c.redirect('/app'); return box(x, t('Start free'), t('Set up in about ten minutes. No card needed.'), h`<form method="post" class="stack">${f(x, 'name', 'Your name', { req: true, attr: 'autocomplete="name"' })}${f(x, 'business', 'Business name', { req: true, attr: 'autocomplete="organization"' })}${f(x, 'email', 'Email', { req: true, type: 'email', attr: 'autocomplete="email"' })}${f(x, 'password', 'Password', { req: true, type: 'password', attr: 'autocomplete="new-password" minlength="10"', hint: t('At least 10 characters.') })}<button class="btn pri big">${t('Create my account')}</button><p class="mut">${t('By signing up you agree to the')} <a href="/terms">${t('Terms')}</a> ${t('and')} <a href="/privacy">${t('Privacy')}</a>.</p></form><p>${t('Already have an account?')} <a href="/login">${t('Log in')}</a></p>`) })
r.post('/signup', async c => {
  const x = c.get('x'); await limit(x, 'signup:' + ip(x), 8, 3600)
  const name = await x.need('name', 'Your name'), biz = await x.need('business', 'Business name'), email = (await x.need('email', 'Email')).toLowerCase(), pw = await x.need('password', 'Password')
  if (!isEmail(email)) throw new Oops('That email address does not look right.'); pwRule(pw)
  if (await x.db.one('SELECT id FROM users WHERE email=?', email)) throw new Oops('An account with this email already exists. Please log in.')
  const uid = id(); await x.db.stmtIns('users', { id: uid, email, name: name.slice(0, 80), pass: await hashPw(pw), created: now() }).run()
  const w = await newWorkspace(x, uid, biz); await signIn(x, uid, w)
  return x.go('/app', 'Welcome to AutoNovaQ CRM. Follow the checklist to get ready.')
})
r.get('/login', c => { const x = c.get('x'), t = x.t; if (x.u) return c.redirect('/app'); return box(x, t('Welcome back'), t('Your leads are waiting.'), h`<form method="post" class="stack">${f(x, 'email', 'Email', { req: true, type: 'email', attr: 'autocomplete="email" autofocus' })}${f(x, 'password', 'Password', { req: true, type: 'password', attr: 'autocomplete="current-password"' })}<button class="btn pri big">${t('Log in')}</button></form><p><a href="/forgot">${t('Forgot your password?')}</a></p><p>${t('New here?')} <a href="/signup">${t('Create a free account')}</a></p>`) })
r.post('/login', async c => {
  const x = c.get('x'), email = (await x.need('email', 'Email')).toLowerCase(), pw = await x.need('password', 'Password')
  await limit(x, 'login:' + ip(x), 30, 900); await limit(x, 'login:' + email, 10, 900)
  const u = await x.db.one('SELECT * FROM users WHERE email=?', email), good = await checkPw(pw, u?.pass ?? DUMMY)
  if (!u || !good) throw new Oops('Email or password is not correct.', 401)
  if (u.totp_on) { const e = Date.now() + 3e5, v = `${u.id}.${e}`; setCookie(x, 'tfa', `${v}.${await hmac(c.env.APP_KEY, 'tfa' + v)}`, 300); return x.go('/login/code') }
  await signIn(x, u.id, null); return x.go('/app')
})
r.get('/login/code', c => { const x = c.get('x'), t = x.t; return box(x, t('Two-step login'), t('Enter the 6-digit code from your authenticator app.'), h`<form method="post" class="stack">${f(x, 'code', 'Code', { req: true, attr: 'inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" autofocus' })}<button class="btn pri big">${t('Continue')}</button></form>`) })
r.post('/login/code', async c => {
  const x = c.get('x'), [uid, e, sig] = getCookie(c, 'tfa').split('.')
  if (!uid || !sig || +e < Date.now() || !same(sig, await hmac(c.env.APP_KEY, `tfa${uid}.${e}`))) return x.go('/login', 'Please log in again.')
  await limit(x, 'tfa:' + uid, 6, 900)
  const u = await x.db.one('SELECT * FROM users WHERE id=?', uid), step = u ? await totpCheck(await open(c.env.APP_KEY, u.totp), await x.need('code', 'Code'), u.totp_last) : 0
  if (!step) throw new Oops('That code is not correct or was already used.', 401)
  await x.db.run('UPDATE users SET totp_last=? WHERE id=?', step, uid); setCookie(x, 'tfa', '', 0); await signIn(x, uid, null); return x.go('/app')
})
r.post('/logout', async c => { const x = c.get('x'); if (x.sid) await x.db.run('DELETE FROM sessions WHERE id=?', x.sid); setCookie(x, 'anq', '', 0); return x.go('/') })
r.get('/forgot', c => { const x = c.get('x'), t = x.t; return box(x, t('Forgot your password?'), t('For your safety, reset links are given by a person who can check it is you.'), h`<ol class="steps"><li>${t('Team member: ask your workspace owner. They can create a reset link in Team & roles.')}</li><li>${t('Workspace owner: message AutoNovaQ on WhatsApp from your registered number.')}</li></ol><p><a class="btn pri" href="/contact">${t('Contact AutoNovaQ')}</a> <a class="btn" href="/login">${t('Log in')}</a></p>`) })
r.get('/reset/:tok', async c => { const x = c.get('x'), t = x.t; if (!await x.db.one('SELECT id FROM resets WHERE id=? AND exp>?', await sha(x.p('tok')), now())) throw new Oops('This link has expired or was already used.', 404); return box(x, t('Choose a new password'), '', h`<form method="post" class="stack">${f(x, 'password', 'New password', { req: true, type: 'password', attr: 'autocomplete="new-password" minlength="10"', hint: t('At least 10 characters.') })}<button class="btn pri big">${t('Save password')}</button></form>`) })
r.post('/reset/:tok', async c => {
  const x = c.get('x'), k = await sha(x.p('tok')), s = await x.db.one('SELECT uid FROM resets WHERE id=? AND exp>?', k, now()); if (!s) throw new Oops('This link has expired or was already used.', 404)
  const pw = await x.need('password', 'Password'); pwRule(pw)
  await c.env.DB.batch([c.env.DB.prepare('UPDATE users SET pass=? WHERE id=?').bind(await hashPw(pw), s.uid), c.env.DB.prepare('DELETE FROM resets WHERE uid=?').bind(s.uid), c.env.DB.prepare('DELETE FROM sessions WHERE uid=?').bind(s.uid)])
  return x.go('/login', 'Password saved. Please log in.')
})
export async function resetLink(x: X, uid: string) { const k = secret(); await x.db.run('DELETE FROM resets WHERE uid=?', uid); await x.db.run('INSERT INTO resets(id,uid,exp) VALUES(?,?,?)', await sha(k), uid, new Date(Date.now() + 864e5).toISOString()); return `${x.origin}/reset/${k}` }

r.get('/invite/:tok', async c => {
  const x = c.get('x'), t = x.t, i = await x.db.one('SELECT i.*,w.name FROM invites i JOIN workspaces w ON w.id=i.ws WHERE i.id=? AND i.exp>?', await sha(x.p('tok')), now()); if (!i) throw new Oops('This invitation has expired or was already used.', 404)
  const known = await x.db.one('SELECT id FROM users WHERE email=?', i.email)
  return box(x, t('Join {w}', { w: i.name }), i.email, h`<form method="post" class="stack">${known ? '' : f(x, 'name', 'Your name', { req: true })}${f(x, 'password', known ? 'Your password' : 'Choose a password', { req: true, type: 'password', attr: known ? 'autocomplete="current-password"' : 'autocomplete="new-password" minlength="10"' })}<button class="btn pri big">${t('Join the team')}</button></form>`)
})
r.post('/invite/:tok', async c => {
  const x = c.get('x'), k = await sha(x.p('tok')), i = await x.db.one('SELECT * FROM invites WHERE id=? AND exp>?', k, now()); if (!i) throw new Oops('This invitation has expired or was already used.', 404)
  await limit(x, 'invite:' + k, 10, 900)
  const pw = await x.need('password', 'Password'), u = await x.db.one('SELECT * FROM users WHERE email=?', i.email); let uid = u?.id as string
  if (u) { if (!await checkPw(pw, u.pass)) throw new Oops('Email or password is not correct.', 401); if (u.totp_on && x.u?.id !== u.id) throw new Oops('Please log in first, then open this link again.') }
  else { pwRule(pw); uid = id(); await x.db.stmtIns('users', { id: uid, email: i.email, name: (await x.need('name', 'Your name')).slice(0, 80), pass: await hashPw(pw), created: now() }).run() }
  await c.env.DB.batch([x.db.stmtIns('members', { ws: i.ws, uid, role: i.role, access: i.access, created: now() }), c.env.DB.prepare('DELETE FROM invites WHERE id=?').bind(k)])
  await signIn(x, uid, i.ws); return x.go('/app', 'You have joined the team.')
})
r.get('/new-workspace', c => { const x = c.get('x'), t = x.t; if (!x.u) return c.redirect('/login'); return box(x, t('Create a workspace'), t('One workspace per business.'), h`<form method="post" class="stack">${f(x, 'business', 'Business name', { req: true })}<button class="btn pri big">${t('Create')}</button></form>`) })
r.post('/new-workspace', async c => {
  const x = c.get('x'); if (!x.u) return c.redirect('/login'); const n = await x.db.one<{ n: number }>("SELECT COUNT(*) n FROM members WHERE uid=? AND role='owner'", x.u.id)
  if (n!.n >= 5) throw new Oops('You already own five workspaces.'); const w = await newWorkspace(x, x.u.id, await x.need('business', 'Business name')); await x.db.run('UPDATE sessions SET ws=? WHERE id=?', w, x.sid); return x.go('/app')
})
r.post('/switch', A(), async c => { const x = c.get('x'), w = (await x.form()).ws; if (await x.db.one('SELECT ws FROM members WHERE uid=? AND ws=?', x.U.id, w)) await x.db.run('UPDATE sessions SET ws=? WHERE id=?', w, x.sid); return x.go('/app') })

// First-run: whoever holds the one-time SETUP_TOKEN secret creates the platform admin. Closed for ever afterwards.
const setupOk = async (x: X, tok: string) => { await limit(x, 'setup:' + ip(x), 10, 900); if (!x.env.SETUP_TOKEN || !same(tok, x.env.SETUP_TOKEN) || await x.db.one('SELECT id FROM users WHERE is_admin=1')) throw new Oops('That page does not exist.', 404) }
r.get('/setup', async c => { const x = c.get('x'), t = x.t; await setupOk(x, x.q('token')); return box(x, t('Create the platform admin'), t('This page works once. The admin approves plans, sets the bKash number and answers support.'), h`<form method="post" class="stack"><input type="hidden" name="token" value="${x.q('token')}">${f(x, 'name', 'Your name', { req: true })}${f(x, 'email', 'Email', { req: true, type: 'email' })}${f(x, 'password', 'Password', { req: true, type: 'password', attr: 'autocomplete="new-password" minlength="10"' })}<button class="btn pri big">${t('Create admin')}</button></form>`) })
r.post('/setup', async c => {
  const x = c.get('x'); await setupOk(x, (await x.form()).token ?? ''); const email = (await x.need('email', 'Email')).toLowerCase(), pw = await x.need('password', 'Password'), name = await x.need('name', 'Your name'); if (!isEmail(email)) throw new Oops('That email address does not look right.'); pwRule(pw)
  if (await x.db.one('SELECT id FROM users WHERE email=?', email)) throw new Oops('An account with this email already exists. Please log in.')
  const uid = id(); await x.db.stmtIns('users', { id: uid, email, name, pass: await hashPw(pw), is_admin: 1, created: now() }).run()
  const w = await newWorkspace(x, uid, 'AutoNovaQ'); await x.db.run("UPDATE workspaces SET plan='enterprise' WHERE id=?", w); await signIn(x, uid, w); return x.go('/admin', 'Admin created. Set your bKash number first.')
})
