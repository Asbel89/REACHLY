-- ============================================================================
-- 0009_column_level_security.sql
--
-- Additive, non-destructive hardening on top of 0001..0008.
-- Addresses the "mass assignment / no column-level RLS" gap (SEC-014 /
-- OWASP API3:2023 BOPLA). RLS remains row-level; these BEFORE UPDATE triggers
-- add COLUMN-level restrictions for non-admins, and CHECK constraints add
-- file-invariants. Nothing here grants new privileges or drops data.
--
-- !!! NOT APPLIED AUTOMATICALLY !!!
-- Apply on a STAGING project first. Then verify:
--   1. run `supabase/verify.sql`
--   2. run pgTAP RLS tests proving:
--      - a non-admin cannot change profiles.id/os_number/created_at
--      - a non-admin cannot change notifications.title/message/link/user_id
--      - a non-admin cannot change resumes.storage_path to another user's folder
--      - a non-admin cannot insert candidate_subscriptions with applications_completed=true
--      - existing app flows still work (onboarding, contact, locale, mark-read,
--        resume upload, select_plan, admin actions)
--   3. CHECK constraints added `NOT VALID` then `VALIDATE` after inspecting data:
--      `alter table public.resumes validate constraint resumes_mime_pdf;` etc.
-- The app runs as `authenticated` + RLS (not service_role); triggers apply to it.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- profiles: protect identity / immutable / system-owned columns from non-admins
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    if new.id is distinct from old.id then
      raise exception 'cannot change profiles.id';
    end if;
    if new.os_number is distinct from old.os_number then
      raise exception 'cannot change profiles.os_number';
    end if;
    if new.created_at is distinct from old.created_at then
      raise exception 'cannot change profiles.created_at';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

revoke all on function public.protect_profile_columns() from public;

-- NOTE: profile_status / email / full_name remain app-managed for non-admins
-- today; protecting those too requires moving sensitive writes (e.g. onboarding
-- submit) into SECURITY DEFINER RPCs. Tracked as remaining risk in SECURITY.md.

-- ---------------------------------------------------------------------------
-- notifications: a non-admin may only toggle is_read; not content or target
-- ---------------------------------------------------------------------------
create or replace function public.protect_notification_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    if new.title is distinct from old.title
       or new.message is distinct from old.message
       or new.link is distinct from old.link
       or new.user_id is distinct from old.user_id
       or new.created_at is distinct from old.created_at then
      raise exception 'non-admin may only update notifications.is_read';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_notification_columns on public.notifications;
create trigger protect_notification_columns
  before update on public.notifications
  for each row execute function public.protect_notification_columns();

revoke all on function public.protect_notification_columns() from public;

-- ---------------------------------------------------------------------------
-- resumes: PDF-only + bounded size invariants (defense in depth vs app checks)
-- ---------------------------------------------------------------------------
alter table public.resumes
  add constraint resumes_mime_pdf check (mime_type = 'application/pdf') not valid;

alter table public.resumes
  add constraint resumes_file_size_bounds check (file_size > 0 and file_size <= 5242880) not valid;

-- resumes: storage object must live in the owner's folder (matches storage RLS)
alter table public.resumes
  add constraint resumes_storage_own_folder
  check (split_part(storage_path, '/', 1) = user_id::text) not valid;

-- ---------------------------------------------------------------------------
-- candidate_subscriptions: restrict non-admin inserts; can't seed paid state
-- ---------------------------------------------------------------------------
drop policy if exists "subscriptions_insert_own" on public.candidate_subscriptions;
create policy "subscriptions_insert_own"
  on public.candidate_subscriptions for insert
  to authenticated
  with check (
    (
      candidate_id = auth.uid()
      and status = 'awaiting_activation'
      and payment_status = 'not_required'
      and applications_completed = false
      and activated_at is null
      and expires_at is null
    )
    or public.is_admin()
  );

-- ---------------------------------------------------------------------------
-- candidate_job_categories: DB-enforce max_job_categories (not just RPC)
-- ---------------------------------------------------------------------------
create or replace function public.enforce_max_job_categories()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  maxc integer;
  cur integer;
begin
  -- Admins are not limited by candidate plan quotas.
  if public.is_admin() then
    return new;
  end if;

  select p.max_job_categories
    into maxc
    from public.candidate_subscriptions cs
    join public.plans p on p.id = cs.plan_id
   where cs.candidate_id = new.candidate_id
     and cs.status in ('awaiting_activation', 'active')
   order by cs.selected_at desc
   limit 1;

  maxc := coalesce(maxc, 1);

  select count(*)
    into cur
    from public.candidate_job_categories
   where candidate_id = new.candidate_id
     and (tg_op = 'INSERT' or id <> new.id);

  if cur + 1 > maxc then
    raise exception 'category_limit_exceeded';
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_max_job_categories on public.candidate_job_categories;
create trigger enforce_max_job_categories
  before insert or update on public.candidate_job_categories
  for each row execute function public.enforce_max_job_categories();

revoke all on function public.enforce_max_job_categories() from public;

-- ---------------------------------------------------------------------------
-- search_path hygiene for remaining non-definer helpers (no object refs, but
-- pin it anyway; safe).
-- ---------------------------------------------------------------------------
-- public.set_updated_at / public.gen_os_number already only touch locals /
-- pg_catalog; leave as-is but document. (No change to avoid drift.)
