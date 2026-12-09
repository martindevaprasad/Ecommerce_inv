# Bokeh — Photography CRM

_Your studio, in sharp focus._

A multi-tenant, multi-branch CRM built around the photography business lifecycle:

**Lead → Enquiry → Follow-up → Quotation → Booking → Advance → Shoot → Editing → Client selection → Delivery → Final payment**

## Quick start

Requires Node.js 20+ and a PostgreSQL database. A free [Neon](https://neon.tech) project works and needs no local install.

1. Link the Neon project and pull its connection strings into the repo-root `.env.local`:
   ```bash
   npm i -g neon@latest
   neon init -y --org-id <org> --project-id <project> --branch production --services postgres
   neon deploy        # writes DATABASE_URL (pooled) and DATABASE_URL_UNPOOLED (direct) to .env.local
   ```
   The API, Prisma CLI and seed script all read `.env.local` automatically ([server/src/env.ts](server/src/env.ts)). App settings such as `PORT` and `DEMO_MODE` stay in `server/.env`.
2. Install, create the tables, load the demo data and start:

```bash
npm install          # installs server + web workspaces, generates the Prisma client
npm run db:migrate   # applies server/prisma/migrations to the database
npm run db:seed      # loads the dummy JSON data
npm run dev          # API on :4000, web app on http://localhost:5173
```

## Deploy to Vercel (frontend + API in one project)

| Path | Served by |
|---|---|
| `/` and all app routes | Static Vite build (`web/dist`) from Vercel's CDN; unknown paths fall back to `index.html` |
| `/api/*` | One serverless function, [api/index.ts](api/index.ts), which runs the same Fastify app as local dev |

The configuration lives in [vercel.json](vercel.json). Because the frontend and the API share one domain, session cookies and requests need no CORS setup.

**Steps:**

1. Push the repo to GitHub, then in Vercel choose **Add New → Project** and import it. Leave **Root Directory** as the repo root, because `vercel.json` sets everything else.
2. Under **Settings → Environment Variables**, add:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | Neon *pooled* connection string (same value as in `.env.local`) |
   | `DATABASE_URL_UNPOOLED` | Neon *direct* connection string (same value as in `.env.local`) |
   | `DEMO_MODE` | `true` for a public demo with one-click logins, otherwise `false` |

   The Neon integration in Vercel's marketplace sets the two database variables under exactly these names.
3. **Deploy.** The build (`npm run vercel-build`) runs `prisma migrate deploy` and then builds the web app, so the database schema is always up to date.
4. If the database is new, seed the demo data once from your machine with `npm run db:seed`. It uses `.env.local`.

**Notes:**
- Use separate Neon branches or databases for Preview and Production deployments. Otherwise previews run migrations against production.
- Changing the schema: edit `schema.prisma`, run `npm run db:migrate:dev -w server -- --name <change>` locally, then commit the new migration folder.
- Uploaded photos aren't stored yet (uploads only register metadata). Real storage needs S3/R2 or Vercel Blob before production use.

Sign in with any demo account. The password for all of them is `password123`. The login screen lists the accounts as one-click buttons.

| Account | Role | What to try |
|---|---|---|
| arjun@lenscraft.in | Owner (+ Admin in a 2nd org) | Everything, including org switching |
| priya@lenscraft.in | Branch manager (Chennai only) | Branch-scoped data |
| karthik@lenscraft.in | Sales manager | Leads board, conversion |
| vikram@lenscraft.in | Photographer | Sees only assigned shoots, no prices |
| rahul@lenscraft.in | Photo editor | Galleries & editing tasks |
| meena@lenscraft.in | Accountant | Finance, payments |
| neha@pixelstory.in | Owner of a separate org | Tenant isolation |

### Seed data

- `server/prisma/seed-data/*.json` holds the dummy data, with one file per table.
- `npm run seed:generate` regenerates the JSON with dates relative to today. It is deterministic.
- `npm run db:seed` wipes the database and loads the JSON files.
- `npm run db:reset` drops all tables, reapplies the migrations, then seeds.
- `npm run db:studio` opens Prisma Studio, a GUI for browsing the data.

The seed contains 2 orgs, 4 branches, 13 users, about 94 customers, 122 leads, 108 bookings, invoices, payments, expenses, tasks, and 49 galleries holding about 1,170 photos. Gallery photos are placeholder images from picsum.photos.

## Stack (all open source)

| Layer | Choice | Licence |
|---|---|---|
| Frontend | React 18 + TypeScript + Vite | MIT |
| Styling | Tailwind CSS 3 + custom components in `web/src/components/ui` | MIT |
| Icons | Tabler Icons | MIT |
| Routing / server state / client state | React Router, TanStack Query, Zustand | MIT |
| Forms | React Hook Form + Zod | MIT |
| API | Node.js + Fastify 5 | MIT |
| ORM / DB | **Prisma** + PostgreSQL (Neon) | Apache-2.0 / PostgreSQL |
| Hosting | Vercel: static frontend + one serverless function for the API | — |
| Auth | Server-side sessions in HttpOnly cookies, bcryptjs | MIT |

### Changes from the original requirement

| Requirement | Now | Later |
|---|---|---|
| PostgreSQL + Drizzle | **Prisma + PostgreSQL** with versioned migrations | — |
| Exclusion constraint for double booking | Overlap check inside the booking transaction | Add a `tstzrange` exclusion constraint on Postgres |
| Redis cache, BullMQ jobs | Automations run in the same DB transaction (`server/src/modules/automation.ts`) | Outbox table + BullMQ workers for email/WhatsApp |
| S3 presigned uploads + Sharp | The upload endpoint registers file metadata only, with placeholder previews | Return presigned S3 URLs; generate previews in a worker |
| Row-Level Security | Tenant scope enforced in every query (`server/src/shared/scope.ts`) | Add RLS on Postgres as a second layer |

## Architecture

```
server/                          Fastify modular monolith
  prisma/schema.prisma           Data model (tenant-scoped by organizationId)
  prisma/seed-data/              Dummy JSON + generator
  src/shared/domain.ts           Statuses + booking state machine (shared with web)
  src/shared/permissions.ts      Role → permission presets (shared with web)
  src/plugins/auth.ts            Session → user → membership → tenant context
  src/shared/scope.ts            Branch / assignment scoping for every query
  src/modules/*                  auth, organizations, customers, leads, bookings,
                                 catalog, finance, tasks, media, dashboard
web/                             React SPA
  src/components/ui/             Button, Field/Input/Select, Badge, Card, Modal,
                                 Drawer, Menu, Tabs, Toast, Skeleton, …
  src/layout/                    App shell, sidebar, branch picker, ⌘K search
  src/pages/                     One folder/file per module (lazy-loaded)
```

### Security model

- **Tenant isolation:**
  - The API resolves the organization from the user's membership on the server.
  - The `x-org-id` header only *selects* an organization. Membership is always verified.
  - Every query includes `organizationId`.
- **RBAC:**
  - Each role is a preset of `resource.action` permissions.
  - Every route is protected by `guard(...permissions)`, and the UI hides what you can't use.
- **Branch scope:** a member can be limited to selected branches.
- **Assignment scope:**
  - Photographers, editors and freelancers see only the bookings they are assigned to, even across branches.
  - Prices are hidden from them.
- **Integrity:**
  - Booking status changes follow an explicit state machine.
  - Package prices are snapshotted into each booking.
  - Payment recording accepts an `Idempotency-Key` header.
  - Studio double-booking is rejected with a 409.
- **Audit log** for invitations, role changes, bookings, payments and gallery publishing.

## UI & design system

- **Design tokens:**
  - Neutral `ink-*` and `surface`/`canvas` colours are CSS variables in [web/src/index.css](web/src/index.css), so every page supports **light and dark mode** (choose Light, Dark or Auto from the user menu or the top bar).
  - The organization's brand colour generates the `brand-*` scale for both themes ([web/src/lib/theme.ts](web/src/lib/theme.ts)).
- **Components** live in `web/src/components/ui`: buttons, inputs, segmented filters, badges, KPI stats with sparklines and deltas, cards, modals, drawers, menus, tabs, tooltips, toasts and skeletons.
- **Charts:** dependency-free SVG components in `web/src/components/charts.tsx`: area chart, sparkline, funnel, bar list and donut.
- **Shell:** dark navigation rail with live counts, workspace switcher, breadcrumbs, notifications inbox and ⌘K command palette.
- **Shortcuts:** `Ctrl K` opens search; `Ctrl \` collapses the sidebar.

## What's implemented

- **Auth & tenancy:** login/logout, sessions, org switcher, 4-step resumable onboarding wizard, branch picker
- **Dashboard:**
  - KPIs adapt to the user's role.
  - Charts compare collected cash with expenses.
  - Panels for upcoming shoots, follow-ups due, my tasks, the pipeline, branch performance, and an onboarding checklist.
- **Leads:**
  - Drag-and-drop board and a list view.
  - New-enquiry form with live duplicate detection.
  - Activity timeline, plus WhatsApp and call shortcuts.
  - Lost reasons, and lead → booking conversion that never creates duplicate customers.
- **Quotations:**
  - Builder with one page per event, a services list and a price per page, plus a terms page.
  - Nineteen PDF designs with a live preview, grouped in the picker. **Tamil wedding:** Thoranam, Kuthuvilakku, Pattu Saree, Kolam, Gopuram, Malligai. **Hindu & Indian:** Sage Arch (the default), Thamarai, Kalasam, Mehendi. **Christian:** Wedding Bells, Grace (doves). **Muslim:** Nikah (mihrab arch), Qandeel (lanterns). **Events & other shoots:** Valaikaapu, Confetti, Fairy Lights, Little Moments, Studio Classic. The artwork stays in the margins and never covers the quotation or the terms. Designs are data in `web/src/documents/themes.ts`, and the artwork is in `web/src/documents/art.tsx`.
  - Download, share, mark sent (optionally emailing the PDF), accept, decline, duplicate, archive.
- **Customers:** searchable list with lifetime value and balance; 360° profile with bookings, enquiries, invoices, payments and galleries
- **Bookings:**
  - List filtered by lifecycle stage.
  - Booking workspace with a stepper and status transitions that create tasks automatically.
  - Team assignment with overlap warnings, commercials, payments and history.
  - New-booking form with multiple events, team, studio reservation and live GST pricing.
- **Calendar:** month grid and agenda, filterable by branch and team member
- **Galleries:**
  - Grid of galleries with selection progress.
  - Detail view with a masonry layout, favourites, comments, a lightbox and uploads.
  - Send for selection, then deliver; the booking status advances automatically.
- **Tasks:** inbox grouped by overdue, today, this week and later
- **Finance:**
  - Collection health, invoices, payments and expenses.
  - Raise an invoice for the booking amount (to take an advance early) or for extra charges; void an unpaid invoice.
  - Invoice PDF and a numbered receipt PDF per payment (advance, part or final) with the balance due.
  - Expenses with add, edit and delete.
- **Archive and delete:** leads, customers and bookings can be archived and restored; delete is allowed only when nothing depends on the record
- **CSV import:** customers, leads, past bookings and expenses, with column matching, a dry run and day-first dates
- **Photo storage:** direct browser uploads to any S3-compatible bucket (S3, R2) through signed URLs, with previews made in the browser
- **Notifications:** transactional outbox delivering email (SMTP) and WhatsApp Cloud API templates, with a message log and retry
- **Background jobs:** overdue invoices, event reminders, lead follow-ups, quotation and gallery expiry, housekeeping — on an in-process timer or a cron endpoint for serverless
- **Catalog:** packages (create/edit) and services
- **Team & branches:** invite members, change roles, branch access, suspend members, add branches
- **Settings:** org profile, brand colour (themes the whole app), document details and standard terms, integration status with test buttons, notification switches, background jobs, message log, audit log

Storage, email and WhatsApp are connected per studio in **Settings → Integrations**; the keys are stored encrypted (set `SETTINGS_ENCRYPTION_KEY` on the server). Environment variables can supply deployment-wide defaults, and configure the job scheduler. See [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md). Day-to-day use is described in [docs/SOP.md](docs/SOP.md).

## Suggested next steps

1. WhatsApp webhook: delivery and read receipts, incoming replies, opt-outs; send the quotation PDF as a document template
2. Client portal: public gallery links with short-lived signed URLs and client login
3. Payment gateways (Razorpay/Cashfree) with webhook reconciliation
4. Contract e-signature
5. Week/day/timeline calendar views and staff leave
6. Resumable (multipart) uploads for large video files
7. Automated cross-tenant access tests
