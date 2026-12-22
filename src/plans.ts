export type Plan = { key: string; name: string; month: number; year: number; contacts: number; invoices: number; members: number; projects: boolean; sync: boolean; for: string; feats: string[] }
const INF = 1e9
// Prices in BDT. Pro includes projects: the old site said both yes and no.
export const PLANS: Record<string, Plan> = {
  free: { key: 'free', name: 'Free', month: 0, year: 0, contacts: 5, invoices: 5, members: 1, projects: false, sync: false, for: 'For trying it with your first clients.', feats: ['Up to 5 clients', '5 invoices per month', 'Pipeline, tasks and follow-ups', 'Invoice links and PDF', 'Income, expenses and profit'] },
  pro: { key: 'pro', name: 'Pro', month: 999, year: 9999, contacts: 250, invoices: INF, members: 3, projects: true, sync: true, for: 'For busy freelancers and growing shops.', feats: ['Up to 250 clients', 'Unlimited invoices', '3 team members', 'WhatsApp inbox and auto replies', 'Facebook lead and ad sync', 'Projects, time and client portal', 'CSV import and export'] },
  business: { key: 'business', name: 'Business', month: 1999, year: 19999, contacts: 500, invoices: INF, members: 10, projects: true, sync: true, for: 'For agencies and sales teams.', feats: ['Up to 500 clients', 'Unlimited invoices', '10 team members', 'Everything in Pro', 'Priority support on WhatsApp'] },
  enterprise: { key: 'enterprise', name: 'Enterprise', month: 0, year: 0, contacts: INF, invoices: INF, members: INF, projects: true, sync: true, for: 'For bigger teams with special needs.', feats: ['Unlimited clients and invoices', 'Unlimited team members', 'Setup and data import help', 'Custom features'] },
}
export const planOf = (w: { plan: string; plan_until: string | null }, day: string) => PLANS[w.plan !== 'free' && w.plan_until && w.plan_until < day ? 'free' : w.plan] ?? PLANS.free
export const lim = (n: number) => n >= INF ? '∞' : String(n)
