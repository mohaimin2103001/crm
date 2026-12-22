import { Hono } from 'hono'
import { load, type C, type Env, type Vars } from './ctx'
import { Oops } from './lib'
import { h, site, a } from './ui'
import pub from './routes/public'
import auth from './routes/auth'
import crm from './routes/crm'
import inbox from './routes/inbox'
import money from './routes/money'
import reports from './routes/reports'
import projects from './routes/projects'
import grow from './routes/grow'
import space from './routes/workspace'
import admin from './routes/admin'
import { hooks } from './routes/hooks'
import { cron } from './jobs'

const app = new Hono<{ Bindings: Env; Variables: Vars }>()

app.use('*', async (c, next) => {
  const url = new URL(c.req.url)
  // Cloudflare tells us the visitor's own scheme. Send plain http to https.
  if (c.req.header('cf-visitor')?.includes('"http"')) return c.redirect(url.href.replace(/^http:/, 'https:'), 301)
  // Webhooks are authenticated by signature, not by cookie, so they skip session and origin checks.
  if (!url.pathname.startsWith('/api/webhooks/')) {
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
      const o = c.req.header('origin')
      if (o !== url.origin) return c.text('Request blocked: it did not come from this site.', 403)
    }
    c.set('x', await load(c as C))
  }
  await next()
  const embed = url.pathname.startsWith('/f/'), hd = c.res.headers
  hd.set('Content-Security-Policy', `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; form-action 'self'; base-uri 'none'; object-src 'none'; frame-ancestors ${embed ? '*' : "'none'"}`)
  if (!embed) hd.set('X-Frame-Options', 'DENY')
  hd.set('X-Content-Type-Options', 'nosniff'); hd.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  hd.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()'); hd.set('Strict-Transport-Security', 'max-age=31536000')
  if (!hd.has('Cache-Control')) hd.set('Cache-Control', 'no-store')
})
app.onError((e, c) => {
  const x = c.get('x'), known = e instanceof Oops
  if (!known) console.error(c.req.method, new URL(c.req.url).pathname, e.stack ?? e.message)
  const status = known ? e.status : 500, msg = known ? e.message : 'Something went wrong on our side. Nothing was lost. Please try again.'
  if (!x) return c.text(msg, status as any)
  return site(x, { title: x.t('Something needs attention'), bare: true, status, body: h`<section class="msg"><h1>${x.t(status === 404 ? 'Not found' : 'Something needs attention')}</h1><p>${x.t(msg)}</p><p><button class="btn pri" data-back>${x.t('Go back')}</button> ${a(x.u ? '/app' : '/', x.t(x.u ? 'Dashboard' : 'Home'))}</p></section>` })
})
app.get('/healthz', async c => { const r = await c.env.DB.prepare('SELECT COUNT(*) n FROM sqlite_master WHERE type=?').bind('table').first<{ n: number }>(); return c.json({ ok: true, tables: r!.n, key: !!c.env.APP_KEY }) })
for (const r of [pub, auth, crm, inbox, money, reports, projects, grow, space, admin, hooks]) app.route('/', r as any)
app.notFound(c => { throw new Oops('That page does not exist.', 404) })

export default { fetch: app.fetch, scheduled: (_e: ScheduledController, env: Env, ctx: ExecutionContext) => ctx.waitUntil(cron(env)) }
