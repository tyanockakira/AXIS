# AXIS

AXIS is a monochrome financial workspace for freelancers and small studios. It brings clients, projects, invoices, transactions, and financial analytics into one focused interface.

> Your business. In focus.

## Public demo

The public Vercel release runs in interactive demo mode and does not require an account. Demo changes are stored in the browser's `localStorage`, so they are private to the current browser and are not a shared cloud workspace. Authentication and personal workspaces remain hidden until Supabase credentials are configured.

## Features

- Overview with cash flow, receivables, recent activity, and active projects
- Finance, clients, projects, invoices, and analytics modules
- Invoice issue, print, payment confirmation, and idempotent payment rules
- Kanban project workflow and CSV export
- Ukrainian and English localization
- Light, dark, and system themes
- Responsive desktop and mobile layout
- Supabase authentication, PostgreSQL persistence, and workspace-isolated RLS for local or future hosted deployment

## Technology

React, TypeScript, Vite, React Router, i18next, Supabase JS, PostgreSQL, and Vercel SPA rewrites. Business values are calculated in integer minor units to avoid floating-point rounding errors.

## Screenshots

Replace these placeholders with optimized screenshots before publishing the portfolio page.

![AXIS overview — light theme](docs/screenshots/overview-light.png)

![AXIS analytics — dark theme](docs/screenshots/analytics-dark.png)

## Local demo setup

```powershell
npm ci
npm run dev
```

Open `http://127.0.0.1:5173/`. Without `.env.local`, AXIS stays in demo mode. The available checks are:

```powershell
npm run build
npm run lint
npm test
```

Vercel serves the SPA through [`vercel.json`](vercel.json), which rewrites direct non-asset routes to `index.html`.

## Local backend setup

The complete backend is versioned in [`supabase/`](supabase/). It includes authentication configuration, migrations, seed data, RLS policies, atomic invoice payment commands, and database tests.

1. Install and start Docker Desktop and the Supabase CLI.
2. From the project directory, run `supabase start`.
3. Apply the schema and seed with `supabase db push --local --include-seed`.
4. Copy `.env.example` to `.env.local` and set the local publishable key from `supabase status`.
5. Start Vite again with `npm run dev -- --host 127.0.0.1 --port 5173`.

Local service ports, Mailpit testing, and database verification are documented in [`docs/LOCAL_BACKEND.md`](docs/LOCAL_BACKEND.md). Never place service-role keys in the frontend or commit local credentials.

## Project structure

`src/app` contains routing and application initialization. `src/pages` contains workspace pages. `src/features/demo` contains the browser-only demo data source. `src/features/account` contains the optional Supabase account integration. `supabase/migrations` contains the versioned database contract.

## License

This repository is a portfolio project. Add the intended license before distributing the source publicly.
