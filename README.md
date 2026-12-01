# Reachly

Reachly is a bilingual (PT-BR / EN) platform for Brazilian professionals looking for work in Ireland. Candidates create a profile, upload a PDF CV once, review their consent, and track every application prepared on their behalf. An admin team manages the review queue, records real submissions, and keeps internal notes.

The product is deliberately honest: Reachly does **not** guarantee interviews, offers or responses, and an application is never shown as "submitted" until a real submission is recorded.

## Features

**Public site**

- Landing page with the how-it-works flow, benefits, honest preview and a clear disclaimer.
- Privacy policy, terms of service and contact page with FAQ.
- Language selector (PT-BR default, EN), persisted in a cookie.

**Auth**

- Email/password sign-up, login, logout, password recovery and password update.
- Cookie-bound Supabase sessions refreshed by middleware.
- Protected `/dashboard` and `/admin` routes.

**Candidate area**

- Five-step onboarding: personal, professional, preferences, CV upload and review with consent.
- Draft autosave, PDF-only upload (max 5 MB, magic-byte checked) to a private bucket, CV replacement and viewing through signed URLs.
- Dashboard with four stat cards, recent applications and an activity timeline.
- Profile, CV manager, applications list (search/status/date filters), application detail with history and withdrawal, notifications and settings.
- Account settings for contact details, password and consent withdrawal/re-grant.

**Admin area**

- Dashboard with candidate/application metrics and the approval queue.
- Candidate list and detail with profile, CV and application history.
- Application list with filters, creation, status transitions, submission dates, internal notes and history.
- Recruiters/companies view generated from real application data (no fake directory).
- Environment/settings overview.
- Every admin action still runs through the database RLS policies via the `user_roles` table.

## Tech stack

- Next.js 15 (App Router, Server Actions) + React 19
- TypeScript (strict)
- Tailwind CSS 3
- Supabase (Postgres, Auth, Storage, Realtime) with `@supabase/ssr`
- Zod + React Hook Form
- Lucide React icons
- Vitest

## Getting started

### 1. Requirements

- Node.js 20+
- A Supabase project (free tier is enough for development)

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

```bash
cp .env.example .env.local
```

Fill in:

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public URL, e.g. `http://localhost:3000` (no trailing slash) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase Project Settings → API → publishable key (recommended) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Legacy alternative: Supabase Project Settings → API → anon/public key |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Address shown on the Contact page (replace the placeholder) |

Never commit `.env.local`. Only the Supabase publishable (or legacy anon) key belongs in the browser.

### 4. Create the database

Open the Supabase SQL editor and run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql), or use the Supabase CLI:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

The migration creates all tables, constraints, indexes, triggers, RLS policies, RPCs, the private `resumes` storage bucket and the Realtime publication. See [`docs/supabase-setup.md`](docs/supabase-setup.md) for details.

### 5. Create the first admin

1. Register a normal account at `/register` (the sign-up trigger creates its profile).
2. In the Supabase SQL editor, run:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin'
from public.profiles
where email = 'you@example.com'
on conflict (user_id, role) do nothing;
```

3. Sign in. The `/dashboard` layout redirects admins to `/admin`. Admin access is enforced by RLS, not only by UI.

### 6. Run

```bash
npm run dev
```

Open <http://localhost:3000>.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Start the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests |

## Project structure

```text
src/
  actions/            Server actions for auth, onboarding, applications, admin, settings
  app/
    (auth)/           Login, register, password recovery
    admin/            Admin dashboard, candidates, applications, recruiters, settings
    api/resumes/[id]/ Signed CV URL endpoint
    dashboard/        Candidate dashboard, profile, CV, applications, notifications, settings
    onboarding/       Five-step onboarding
    privacy|terms|contact
  components/         UI kit, shell, onboarding, admin and candidate components
  lib/
    i18n/             PT/EN dictionaries, translator and formatters
    supabase/         Browser/server clients, middleware helpers, config
    validations/      Zod schemas
  types/              Shared database and onboarding types
supabase/migrations/  SQL schema, RLS, storage policies and RPCs
docs/                 Supabase setup guide
```

## Security model

- Every table has Row Level Security enabled.
- Candidates can only read and update their own profile, CV metadata, applications, history, consents and notifications.
- Only admins can create applications, change statuses, add history entries or write internal notes.
- Internal notes live in `application_notes`, a table candidates cannot read.
- Admin membership is stored in `user_roles`; users have no write policy on that table.
- CVs are stored in a private bucket. Files are served through short-lived signed URLs after an ownership/admin check.
- Withdrawal uses `SECURITY DEFINER` RPCs so candidates cannot tamper with arbitrary columns.
- Application statuses are constrained in Postgres: `pending_review`/`approved` cannot carry a submission date, while submitted states require one.

## Status model

`pending_review → approved → submitted → viewed_confirmed → response_received → interview_scheduled`

`rejected` and `withdrawn` are terminal. Pending and approved applications are **not** submitted. Only statuses recorded after a real, verifiable submission can appear as sent.

## Limitations

- This repository does not include a live Supabase project or credentials. Auth, uploads and RLS must be verified against your own project.
- No outbound email is sent by the app. Notifications are internal dashboard records created by admin actions.
- Account deletion is not self-service; use the contact channel described in the privacy policy.

## License

Private project. All rights reserved.
