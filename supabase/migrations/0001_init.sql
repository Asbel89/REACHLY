-- Reachly initial schema
-- Run with the Supabase CLI (`supabase db push`) or paste this file into the
-- Supabase SQL editor on a fresh project. The script is idempotent where
-- PostgreSQL allows it, but it is intended for the initial setup.

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
create extension if not exists "pgcrypto" with schema extensions;

-- ---------------------------------------------------------------------------
-- Helper: updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- One row per auth user. Created automatically by the auth trigger below.
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  phone text,
  whatsapp text,
  location text,
  eircode text,
  english_level text check (
    english_level is null
    or english_level in ('beginner', 'elementary', 'intermediate', 'advanced', 'fluent')
  ),
  work_authorization text check (
    work_authorization is null
    or work_authorization in ('eu_citizen', 'stamp_1', 'stamp_1g', 'stamp_2', 'stamp_4', 'other')
  ),
  availability text check (
    availability is null
    or availability in ('immediately', 'within_1_week', 'within_2_weeks', 'other')
  ),
  locale text not null default 'pt' check (locale in ('pt', 'en')),
  profile_status text not null default 'draft' check (profile_status in ('draft', 'submitted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_status_idx on public.profiles (profile_status);
create index if not exists profiles_created_at_idx on public.profiles (created_at desc);
create index if not exists profiles_email_idx on public.profiles (email);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- professional_profiles
-- ---------------------------------------------------------------------------
create table if not exists public.professional_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  experience text,
  previous_positions text,
  years_of_experience integer check (
    years_of_experience is null
    or (years_of_experience >= 0 and years_of_experience <= 70)
  ),
  education text,
  skills text,
  preferred_positions text,
  preferred_industries text,
  employment_types text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists professional_profiles_user_idx on public.professional_profiles (user_id);

drop trigger if exists professional_profiles_set_updated_at on public.professional_profiles;
create trigger professional_profiles_set_updated_at
before update on public.professional_profiles
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- resumes
-- Metadata for PDFs stored in the private `resumes` bucket.
-- ---------------------------------------------------------------------------
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  file_name text not null,
  storage_path text not null unique,
  mime_type text not null default 'application/pdf',
  file_size bigint not null check (file_size > 0),
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists resumes_user_idx on public.resumes (user_id);
create index if not exists resumes_created_at_idx on public.resumes (created_at desc);
create unique index if not exists resumes_current_unique
  on public.resumes (user_id)
  where is_current;

drop trigger if exists resumes_set_updated_at on public.resumes;
create trigger resumes_set_updated_at
before update on public.resumes
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- applications
-- Status is never shown as "submitted" unless a real submission was recorded.
-- ---------------------------------------------------------------------------
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  company_name text not null,
  job_position text not null,
  job_description text,
  application_method text not null default '',
  application_email text,
  application_message text,
  resume_id uuid references public.resumes (id) on delete set null,
  status text not null default 'pending_review' check (
    status in (
      'pending_review',
      'approved',
      'submitted',
      'viewed_confirmed',
      'response_received',
      'interview_scheduled',
      'rejected',
      'withdrawn'
    )
  ),
  submitted_at timestamptz,
  approved_at timestamptz,
  approved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint applications_submitted_at_check check (
    (status in ('pending_review', 'approved') and submitted_at is null)
    or (
      status in ('submitted', 'viewed_confirmed', 'response_received', 'interview_scheduled')
      and submitted_at is not null
    )
    or status in ('rejected', 'withdrawn')
  )
);

create index if not exists applications_user_idx on public.applications (user_id);
create index if not exists applications_status_idx on public.applications (status);
create index if not exists applications_created_at_idx on public.applications (created_at desc);
create index if not exists applications_company_idx on public.applications (company_name);

drop trigger if exists applications_set_updated_at on public.applications;
create trigger applications_set_updated_at
before update on public.applications
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- application_history
-- ---------------------------------------------------------------------------
create table if not exists public.application_history (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  previous_status text check (
    previous_status is null
    or previous_status in (
      'pending_review',
      'approved',
      'submitted',
      'viewed_confirmed',
      'response_received',
      'interview_scheduled',
      'rejected',
      'withdrawn'
    )
  ),
  new_status text not null check (
    new_status in (
      'pending_review',
      'approved',
      'submitted',
      'viewed_confirmed',
      'response_received',
      'interview_scheduled',
      'rejected',
      'withdrawn'
    )
  ),
  description text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists application_history_application_idx
  on public.application_history (application_id, created_at);

-- ---------------------------------------------------------------------------
-- application_notes (admin only)
-- ---------------------------------------------------------------------------
create table if not exists public.application_notes (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  note text not null,
  created_at timestamptz not null default now()
);

create index if not exists application_notes_application_idx
  on public.application_notes (application_id, created_at desc);

-- ---------------------------------------------------------------------------
-- consents
-- One active consent per user and consent type.
-- ---------------------------------------------------------------------------
create table if not exists public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  consent_type text not null,
  policy_version text not null,
  granted_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists consents_user_idx on public.consents (user_id, granted_at desc);
create unique index if not exists consents_active_unique
  on public.consents (user_id, consent_type)
  where withdrawn_at is null;

-- ---------------------------------------------------------------------------
-- notifications
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  link text,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx
  on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx
  on public.notifications (user_id)
  where is_read = false;

-- ---------------------------------------------------------------------------
-- user_roles
-- Admin access is granted only through this table (service role / SQL editor).
-- ---------------------------------------------------------------------------
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('admin')),
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create index if not exists user_roles_user_idx on public.user_roles (user_id);

-- ---------------------------------------------------------------------------
-- Admin check
-- SECURITY DEFINER avoids recursive RLS evaluation on user_roles.
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = auth.uid()
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Auto-create profile on signup
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, locale, profile_status)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    coalesce(new.email, ''),
    'pt',
    'draft'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Candidate RPC: withdraw an application that was not sent yet
-- ---------------------------------------------------------------------------
create or replace function public.withdraw_application(p_application_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  current_status text;
begin
  if auth.uid() is null then
    raise exception 'unauthorized';
  end if;

  select status
    into current_status
    from public.applications
   where id = p_application_id
     and user_id = auth.uid()
   for update;

  if not found then
    raise exception 'not_found';
  end if;

  if current_status not in ('pending_review', 'approved') then
    raise exception 'invalid_status';
  end if;

  update public.applications
     set status = 'withdrawn'
   where id = p_application_id;

  insert into public.application_history (
    application_id,
    previous_status,
    new_status,
    description,
    created_by
  )
  values (
    p_application_id,
    current_status,
    'withdrawn',
    null,
    auth.uid()
  );
end;
$$;

revoke all on function public.withdraw_application(uuid) from public;
grant execute on function public.withdraw_application(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Candidate RPC: withdraw active consent
-- ---------------------------------------------------------------------------
create or replace function public.withdraw_consent()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'unauthorized';
  end if;

  update public.consents
     set withdrawn_at = now()
   where user_id = auth.uid()
     and withdrawn_at is null;
end;
$$;

revoke all on function public.withdraw_consent() from public;
grant execute on function public.withdraw_consent() to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.professional_profiles enable row level security;
alter table public.resumes enable row level security;
alter table public.applications enable row level security;
alter table public.application_history enable row level security;
alter table public.application_notes enable row level security;
alter table public.consents enable row level security;
alter table public.notifications enable row level security;
alter table public.user_roles enable row level security;

-- profiles
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- professional_profiles
drop policy if exists "professional_select_own_or_admin" on public.professional_profiles;
create policy "professional_select_own_or_admin"
  on public.professional_profiles for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "professional_insert_own" on public.professional_profiles;
create policy "professional_insert_own"
  on public.professional_profiles for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "professional_update_own_or_admin" on public.professional_profiles;
create policy "professional_update_own_or_admin"
  on public.professional_profiles for update
  to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- resumes
drop policy if exists "resumes_select_own_or_admin" on public.resumes;
create policy "resumes_select_own_or_admin"
  on public.resumes for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "resumes_insert_own" on public.resumes;
create policy "resumes_insert_own"
  on public.resumes for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "resumes_update_own_or_admin" on public.resumes;
create policy "resumes_update_own_or_admin"
  on public.resumes for update
  to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- applications: candidates read their own, only admins write directly
drop policy if exists "applications_select_own_or_admin" on public.applications;
create policy "applications_select_own_or_admin"
  on public.applications for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "applications_insert_admin" on public.applications;
create policy "applications_insert_admin"
  on public.applications for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "applications_update_admin" on public.applications;
create policy "applications_update_admin"
  on public.applications for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- application_history: read by owner or admin, written by admins/RPC
drop policy if exists "history_select_own_or_admin" on public.application_history;
create policy "history_select_own_or_admin"
  on public.application_history for select
  to authenticated
  using (
    public.is_admin()
    or exists (
      select 1
      from public.applications a
      where a.id = application_id
        and a.user_id = auth.uid()
    )
  );

drop policy if exists "history_insert_admin" on public.application_history;
create policy "history_insert_admin"
  on public.application_history for insert
  to authenticated
  with check (public.is_admin());

-- application_notes: admin only
drop policy if exists "notes_select_admin" on public.application_notes;
create policy "notes_select_admin"
  on public.application_notes for select
  to authenticated
  using (public.is_admin());

drop policy if exists "notes_insert_admin" on public.application_notes;
create policy "notes_insert_admin"
  on public.application_notes for insert
  to authenticated
  with check (public.is_admin());

-- consents
drop policy if exists "consents_select_own_or_admin" on public.consents;
create policy "consents_select_own_or_admin"
  on public.consents for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "consents_insert_own" on public.consents;
create policy "consents_insert_own"
  on public.consents for insert
  to authenticated
  with check (user_id = auth.uid());

-- notifications
drop policy if exists "notifications_select_own_or_admin" on public.notifications;
create policy "notifications_select_own_or_admin"
  on public.notifications for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "notifications_insert_admin" on public.notifications;
create policy "notifications_insert_admin"
  on public.notifications for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "notifications_update_own_or_admin" on public.notifications;
create policy "notifications_update_own_or_admin"
  on public.notifications for update
  to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- user_roles: read own role or all roles as admin, writable only by service role
drop policy if exists "user_roles_select_own_or_admin" on public.user_roles;
create policy "user_roles_select_own_or_admin"
  on public.user_roles for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------------
-- Table privileges (RLS still applies)
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.professional_profiles to authenticated;
grant select, insert, update on public.resumes to authenticated;
grant select, insert, update on public.applications to authenticated;
grant select, insert on public.application_history to authenticated;
grant select, insert on public.application_notes to authenticated;
grant select, insert on public.consents to authenticated;
grant select, insert, update on public.notifications to authenticated;
grant select on public.user_roles to authenticated;

-- ---------------------------------------------------------------------------
-- Storage bucket and policies for CV PDFs
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 5242880, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "resumes_storage_select_own_or_admin" on storage.objects;
create policy "resumes_storage_select_own_or_admin"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'resumes'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

drop policy if exists "resumes_storage_insert_own" on storage.objects;
create policy "resumes_storage_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "resumes_storage_update_own" on storage.objects;
create policy "resumes_storage_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "resumes_storage_delete_own_or_admin" on storage.objects;
create policy "resumes_storage_delete_own_or_admin"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'resumes'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

-- ---------------------------------------------------------------------------
-- Realtime publication for dashboards
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.applications;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.application_history;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.profiles;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.notifications;
    exception when duplicate_object then null;
    end;
  end if;
end;
$$;
