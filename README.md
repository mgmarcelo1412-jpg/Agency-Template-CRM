# Northlight Agency CRM

A small-agency CRM that puts **Marketing, Sales and Finance in one workspace**, so a campaign, the leads it produced, the deal that followed and the invoice that got paid all live on the same client profile.

- Next.js (App Router) + TypeScript + Tailwind CSS
- Works as a browser-local demo, or can use Supabase for shared data and employee logins
- Realistic demo data, saved in `localStorage` until Supabase is configured
- Charts are hand-written SVG/HTML, so there are no chart libraries to install
- Demo records only. There is **no payment processing, no payment details are collected, and nothing is filed or sent**

## What's inside

| Area | What you can do |
| --- | --- |
| **Dashboard** | Nine headline numbers grouped by department (campaign spend, leads, conversion rate, pipeline value, won deals, win rate, revenue, outstanding invoices, expenses, cash flow), revenue vs expenses, pipeline by stage, cash flow, lead outcomes, upcoming tasks and recent activity |
| **Marketing** | Campaigns with channel, budget, spend, dates, status and owner. Impressions, clicks, leads, cost per lead and conversion rate. Filters, lead outcomes, spend by channel, and a detail page per campaign with funnel, linked leads, expenses, deals, tasks, notes and activity |
| **Sales** | Pipeline board (New, Qualified, Proposal, Negotiation, Won, Lost) with drag and drop and a stage menu on each card, leads, and contacts. Deals have a value, expected close date and a linked client and campaign. Leads can be turned into deals |
| **Finance** | Invoices (draft, sent, paid, and overdue worked out from the due date), categorised expenses linked to campaigns or projects, revenue and expense summaries, cash flow |
| **Clients** | One shared profile per client: contacts, campaigns, leads, deals, invoices, projects, tasks, notes and an activity timeline |
| **Reports** | Revenue vs expenses over 6 or 12 months, deals by stage, lead sources, campaign performance and return, revenue by client, CSV export |
| **Tasks** | Priority, due date, owner and completion status. Tasks can be linked to a client, campaign or deal |

Notes and activity are everywhere: adding a note, moving a deal, marking an invoice paid, completing a task or changing a campaign status writes to the activity history automatically.

### About the demo data

The sample agency is **Northlight Studio**, with five team members, 13 clients and prospects, 14 campaigns, about 130 leads, 18 deals, 32 invoices and 50 expenses. Dates are generated relative to *today* when the data is first created, so there are always some overdue invoices, upcoming tasks and recent activity. It uses a seeded random generator, so *Reset demo data* always produces the same story.

How the pieces relate:

- A **campaign** either runs for a client or is the agency's own marketing (shown as *Internal*).
- A **lead** links to the campaign that produced it. Leads from a client's campaign are shown against that client. Leads from the agency's own campaigns, referrals and the website are *agency prospects*.
- A **deal** (opportunity) links to a client and can credit the campaign it came from. **Won** deal value is what the reports attribute back to campaigns.
- An **invoice** links to a client (and optionally a project). Revenue is counted when an invoice is **paid** (cash basis).
- An **expense** can link to a campaign or a project. Campaign spend in the demo data is also booked as expenses, so Marketing and Finance agree.

## Run it locally

You need Node.js 18.18 or newer.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

Other commands:

```bash
npm run build       # production build
npm run start       # serve the production build
npm run typecheck   # TypeScript check without building
```

### Starting over

Use **Reset demo data** at the bottom of the sidebar. In local demo mode, clear the site's `localStorage` entry named `northlight-crm:v1` in your browser's developer tools. With Supabase configured, CRM data is shared by signed-in employees.

## Deploy to Vercel

1. Push this folder to a GitHub, GitLab or Bitbucket repository.
2. In Vercel choose **Add New → Project** and import the repository.
3. Leave the framework preset as **Next.js**. The defaults work: install `npm install`, build `npm run build`, no output directory to set.
4. Click **Deploy**. There are no environment variables to add.

Or with the CLI:

```bash
npm i -g vercel
vercel          # preview deployment
vercel --prod   # production deployment
```

Add the Supabase environment variables in Vercel project settings before deploying the connected version. Without them, the app stays in local demo mode.

### Flexible branch database updates

For the CRM profile, workspace-settings, audit-log, and Finance privacy features on `Flexible`, apply these Supabase migrations in order using the Supabase SQL Editor:

1. `supabase/migrations/202612080003_employee_profiles_and_audit.sql`
2. `supabase/migrations/202612080004_secure_finance_records.sql`

The Finance migration copies invoices, expenses, and client retainer amounts into an RLS-protected table, then clears those values from the general workspace JSON. The original values remain in the new Finance table. The Flexible app intentionally shows a setup message if the Finance privacy migration has not been applied, rather than loading the old unprotected Finance fields.

## Project structure

```
src/
  app/                     Pages (App Router)
    page.tsx               Dashboard
    marketing/             Campaign list and campaign details
    sales/                 Pipeline, leads, contacts
    finance/               Overview, invoices, expenses
    clients/               Client list and shared client profile
    reports/               Reports and CSV export
    tasks/                 Tasks
  components/
    ui/                    Buttons, cards, badges, modal, fields, tables
    charts/                SVG/HTML charts (bar, area, donut, horizontal bars)
    features/              Forms, notes, activity and task lists
    shell/                 Sidebar, mobile menu
  lib/
    types.ts               Data model
    seed.ts                Demo data generator
    store.tsx              State, localStorage persistence
    actions.ts             Create, update and delete, plus activity logging
    metrics.ts             Every calculation behind the dashboards and reports
```

## Accessibility and responsiveness

- Keyboard friendly: skip link, visible focus rings, dialogs trap focus and close with Escape, and the pipeline board can be used without dragging (each card has a stage menu)
- Every chart has a text equivalent: legends list all values, and the bar and area charts include a hidden data table for screen readers
- Status is never shown by colour alone: badges and chart legends always carry text
- Tables scroll sideways on small screens, the sidebar becomes a slide-in menu, forms and dialogs become full-width sheets on phones
- Respects the *reduce motion* setting

## Notes

- `next.config.mjs` sets `eslint.ignoreDuringBuilds` because the project does not ship an ESLint configuration. Add one if you want linting in CI.
- The app uses the system font stack, so there are no font downloads and nothing to configure.

## Supabase database and employee logins

The CRM can use Supabase for employee authentication and private per-account Postgres workspaces. Without Supabase environment variables, it continues to use browser-local demo storage.

### Connect a Supabase project

1. Create a Supabase project on the Free plan.
2. In Supabase SQL Editor, run the SQL migration files in order: `202612070001_initial.sql`, then `202612080001_private_employee_workspaces.sql`.
3. Copy .env.example to .env.local and fill in:
   - NEXT_PUBLIC_SUPABASE_URL
   - NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
   - SUPABASE_SERVICE_ROLE_KEY (server-only; never expose it in browser code)
   - SUPABASE_BOOTSTRAP_SECRET (a one-time secret for setting up the first administrator)
4. Restart the Next.js dev server and open /setup-admin. Create the first admin with a username and password.
5. The admin can create employee accounts at Team access. Only admins can open Team access or manage accounts. Employees sign in with username and password; they do not need email addresses. Supabase Auth uses a private synthetic identifier behind the scenes, and no sign-in email is sent.

Each signed-in account has its own private workspace. Employees cannot read one another's CRM records, and admins cannot read employee workspaces. When the private-workspace migration runs, it copies the previous shared workspace into the first active admin's workspace; employees start with empty workspaces. The app keeps browser-local demo storage when Supabase is not configured.

Supabase's Free plan currently includes 500 MB database storage and 50,000 monthly active users. Free projects may pause after a week of inactivity, so it is suitable for training and early use rather than a guaranteed always-on production service. See [Supabase pricing](https://supabase.com/pricing).
