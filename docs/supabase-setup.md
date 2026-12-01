# Supabase setup

This guide walks through a fresh Supabase project for Reachly: database schema, Auth, Storage, Realtime and the first admin.

## 1. Create the project

1. Create a project at <https://supabase.com/dashboard>.
2. Copy the **Project URL** and the **publishable key** (or the legacy **anon/public key**) from **Project Settings → API**.
3. Create `.env.local` from `.env.example` and fill in:

```env
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
NEXT_PUBLIC_CONTACT_EMAIL=<your real contact address>
```

Use the publishable key (or the legacy anon key via `NEXT_PUBLIC_SUPABASE_ANON_KEY`) only. The service role key is not required by the app and must never be exposed to the browser.

## 2. Apply the migration

### Option A — SQL editor (fastest)

1. Open **SQL Editor → New query**.
2. Paste the full contents of [`../supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql).
3. Run it once on a clean project.

### Option B — Supabase CLI

```bash
npm install -g supabase
supabase login
supabase link --project-ref <project-ref>
supabase db push
```

The migration creates:

- `profiles`, `professional_profiles`, `resumes`, `applications`, `application_history`, `application_notes`, `consents`, `notifications`, `user_roles`
- Enums expressed as check constraints, foreign keys, indexes and a status/submission-date constraint
- `set_updated_at`, `handle_new_user`, `is_admin`, `withdraw_application` and `withdraw_consent`
- RLS policies for every table
- The private `resumes` storage bucket and object policies
- Realtime publication entries for applications, history, profiles and notifications

## 3. Auth configuration

In **Authentication → URL Configuration**:

- **Site URL**: `http://localhost:3000` for development or your production URL.
- **Redirect URLs**: add
  - `http://localhost:3000/auth/callback`
  - `https://<your-domain>/auth/callback`

Password recovery and email confirmation use `/auth/callback?next=...`.

In **Authentication → Providers → Email**:

- Enable email/password.
- If you keep **Confirm email** enabled, new users receive a confirmation link before signing in.
- For local testing you may disable confirmation, but production should keep it enabled.

## 4. Verify the signup trigger

The migration adds `on_auth_user_created` on `auth.users`. Every new auth user gets a `profiles` row with `profile_status = 'draft'`.

Test it:

1. Register at `/register`.
2. In the SQL editor:

```sql
select id, email, full_name, profile_status from public.profiles order by created_at desc limit 5;
```

If no row appears:

```sql
select tgname from pg_trigger where tgrelid = 'auth.users'::regclass;
```

Confirm `on_auth_user_created` exists and that the function `public.handle_new_user()` is present.

## 5. Create the first admin

1. Register the admin account normally and, if required, confirm the email.
2. Promote it:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin'
from public.profiles
where email = 'admin@example.com'
on conflict (user_id, role) do nothing;
```

3. Sign in again. `/dashboard` redirects admins to `/admin`.

To remove admin access:

```sql
delete from public.user_roles
where role = 'admin'
  and user_id = (select id from public.profiles where email = 'admin@example.com');
```

Admin checks are database-level (`public.is_admin()` reading `user_roles`). Do not add write policies to `user_roles` for normal users.

## 6. Storage

The migration inserts the bucket:

```sql
select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'resumes';
```

Expected: `public = false`, limit `5242880`, MIME `application/pdf`.

Object paths follow `${auth.uid()}/<uuid>.pdf`. Policies allow:

- Candidates to read/write only their own folder.
- Admins to read any CV and delete objects.

The app never exposes the bucket publicly. `/api/resumes/[id]` checks ownership/admin access and returns a short-lived signed URL.

If you prefer to create the bucket manually, use **Storage → New bucket**: name `resumes`, **private**, 5 MB limit, MIME type `application/pdf`, then run the storage policy section of the migration.

## 7. Realtime

The migration adds these tables to the `supabase_realtime` publication:

```sql
select * from pg_publication_tables where pubname = 'supabase_realtime';
```

If your project has a different publication, add the tables manually in **Database → Replication**:

- `applications`
- `application_history`
- `profiles`
- `notifications`

Realtime is optional. Dashboards also refresh every 60 seconds and when the tab becomes visible.

## 8. RLS smoke test

Use two accounts: candidate A, candidate B, and one admin.

With candidate A's session (or the app UI):

- `select * from applications;` returns only A's rows.
- `select * from application_notes;` returns no rows.
- `select * from user_roles;` returns at most A's own role.
- Updating another candidate's profile affects 0 rows.

With the admin session:

- All profiles, applications, notes and consents are readable.
- Inserting an application and changing its status succeeds.
- `application_notes` inserts succeed and remain hidden from candidates.

Attempting to insert an application as a candidate must fail the RLS check.

## 9. Status and consent RPCs

- `withdraw_application(p_application_id uuid)` only allows `pending_review` or `approved` and writes a history row.
- `withdraw_consent()` marks the active consent row as withdrawn.
- Re-granting consent inserts a new row in `consents`; the partial unique index ensures only one active consent per type.

These functions are `SECURITY DEFINER` with `search_path = public` and are executable only by authenticated users.

## 10. Troubleshooting

**"Supabase is not configured" / auth skipped**
The app treats placeholder values (`your-project`, `your-anon-key`) as unconfigured. Check `.env.local` and restart `npm run dev`.

**Email confirmation links point to localhost**
Update **Authentication → URL Configuration → Site URL** and add the production `/auth/callback` redirect.

**CV upload fails with a policy error**
Confirm the storage policies exist and the object path starts with the user id (the app does this automatically). Confirm the bucket is private.

**Admin sees the candidate dashboard**
The `user_roles` insert did not match the profile email, or the session was cached. Sign out and back in, then re-check:

```sql
select * from public.user_roles where role = 'admin';
```

**Realtime does not update immediately**
Realtime requires the tables in the publication. Dashboards still refresh every 60 seconds as a fallback.

**Build passes but runtime calls fail**
Run `npm run typecheck` and check the Supabase logs under **Logs → API / Postgres** for RLS or constraint errors.
