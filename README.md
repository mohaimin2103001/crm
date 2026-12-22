# AutoNovaQ CRM

A multi-business CRM for small teams in Bangladesh: leads, WhatsApp inbox, pipeline, quotations, invoices, bKash payments, accounts, projects and Facebook ad results. Bangla and English. Live at [crm.autonovaq.com](https://crm.autonovaq.com).

User guide with screenshots: [docs/AutoNovaQ-CRM-User-Guide.pdf](docs/AutoNovaQ-CRM-User-Guide.pdf)

## How it is built

| Part | What it is |
| --- | --- |
| Server | One Cloudflare Worker, TypeScript and Hono, pages rendered on the server |
| Data | Cloudflare D1. Every record carries its workspace id |
| Files | Cloudflare R2 (business logos) |
| Jobs | One schedule, every 15 minutes: recurring invoices, reminders, campaigns, ad results, webhook retries |
| Browser code | One small script, `public/app.js`. No framework |

`src/routes` holds one file per area. `src/core.ts` holds the lead, WhatsApp and ad logic shared by screens, webhooks and jobs. `src/bn.ts` holds the Bangla text.

## Run it on your computer

```sh
npm install
npm run db:local
```

Create `.dev.vars`:

```
APP_KEY=any-long-text
SETUP_TOKEN=local-setup
APP_URL=http://localhost:8790
GRAPH=http://127.0.0.1:8799/v27.0
BREVO=http://127.0.0.1:8799/brevo
```

Then `npm run dev` and open http://localhost:8790. `node scripts/demo.mjs` fills an empty local database with sample data.

## Check it

```sh
npm run typecheck
npm test          # end-to-end, on its own private server with a fake Meta
npm run i18n      # lists text without Bangla
node test/ui.mjs  # browser checks, needs the demo data
```

## Put it online

1. `npx wrangler d1 create autonovaq-crm` and put the id in `wrangler.jsonc`.
2. `npx wrangler r2 bucket create autonovaq-crm-files`
3. `npm run db:remote`
4. `npx wrangler secret put APP_KEY` and `npx wrangler secret put SETUP_TOKEN`, each a long random text. **Never change `APP_KEY` later:** it unlocks the saved WhatsApp, Facebook and Brevo keys.
5. `npm run deploy`
6. Open `/setup?token=<SETUP_TOKEN>` once to create the platform admin.

## Things to know

- Plans are turned on by a person. There is no card payment. bKash payments are checked by hand against the TrxID.
- Each business connects its own Meta app, so no shared Meta approval is needed.
- There is no platform email service. Password reset links are created by an owner or the platform admin.

Fonts: Geist, Instrument Serif and Hind Siliguri, under the SIL Open Font License.
