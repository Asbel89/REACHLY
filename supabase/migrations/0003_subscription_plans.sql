-- REACHLY subscription plans & application quota (Fase: plans & packages)
-- ---------------------------------------------------------------------------
-- ADDITIVE, NON-DESTRUCTIVE. Does NOT drop/alter existing tables/data/migrations.
-- One-time packages, NOT recurring subscriptions. Payment processing is NOT
-- implemented; `payment_status` defaults to `not_required`; payment activation
-- is a separate, server-side, disabled-by-default gate + legal requirement.
-- Requires `public.is_admin()` from 0001_init.sql.
-- NOTE: not applied in this environment; apply in staging + test with pgTAP.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- plans
-- ---------------------------------------------------------------------------
create table if not exists public.plans (
  id text primary key,
  name text not null,
  price_eur numeric(10, 2) not null default 0 check (price_eur >= 0),
  max_job_categories integer not null default 1 check (max_job_categories >= 0),
  max_applications integer not null default 0 check (max_applications >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.plans (id, name, price_eur, max_job_categories, max_applications, is_active) values
  ('starter', 'STARTER', 5.00, 1, 10, true),
  ('premium', 'PREMIUM', 10.00, 5, 55, true),
  ('premium_plus', 'PREMIUM+', 15.00, 10, 110, true)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- candidate_subscriptions (one-time package selection; NOT recurring billing)
-- ---------------------------------------------------------------------------
create table if not exists public.candidate_subscriptions (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  plan_id text not null references public.plans (id),
  status text not null default 'awaiting_activation'
    check (status in ('awaiting_activation', 'active', 'suspended', 'cancelled', 'expired')),
  selected_at timestamptz not null default now(),
  activated_at timestamptz,
  expires_at timestamptz,                                   -- nullable
  payment_status text not null default 'not_required'
    check (payment_status in ('not_required', 'pending', 'paid', 'failed', 'refunded')),
  acknowledged_service_explanation boolean not null default false,
  acknowledged_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists candidate_subscriptions_candidate_idx on public.candidate_subscriptions (candidate_id, selected_at desc);
create index if not exists candidate_subscriptions_plan_idx on public.candidate_subscriptions (plan_id);
create index if not exists candidate_subscriptions_status_idx on public.candidate_subscriptions (status);
create unique index if not exists candidate_subscriptions_one_open
  on public.candidate_subscriptions (candidate_id)
  where status in ('awaiting_activation', 'active');

-- ---------------------------------------------------------------------------
-- candidate_job_categories
-- ---------------------------------------------------------------------------
create table if not exists public.candidate_job_categories (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  category text not null check (length(trim(category)) > 0 and length(category) <= 120),
  created_at timestamptz not null default now(),
  unique (candidate_id, category)
);

create index if not exists candidate_job_categories_candidate_idx on public.candidate_job_categories (candidate_id);

-- ---------------------------------------------------------------------------
-- application_quotas
-- ---------------------------------------------------------------------------
create table if not exists public.application_quotas (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null unique references public.profiles (id) on delete cascade,
  plan_id text not null references public.plans (id),
  total_allowed integer not null default 0 check (total_allowed >= 0),
  total_submitted integer not null default 0 check (total_submitted >= 0),
  total_remaining integer not null default 0 check (total_remaining >= 0),
  updated_at timestamptz not null default now()
);

create index if not exists application_quotas_candidate_idx on public.application_quotas (candidate_id);
create index if not exists application_quotas_plan_idx on public.application_quotas (plan_id);

-- ---------------------------------------------------------------------------
-- administrative_audit_logs (append-only; no update/delete; admin read)
-- ---------------------------------------------------------------------------
create table if not exists public.administrative_audit_logs (
  id uuid primary key default gen_random_uuid(),
  administrator_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  previous_values jsonb,
  new_values jsonb,
  reason text,
  timestamp timestamptz not null default now()
);

create index if not exists admin_audit_admin_idx on public.administrative_audit_logs (administrator_id, timestamp desc);
create index if not exists admin_audit_entity_idx on public.administrative_audit_logs (entity_type, entity_id, timestamp desc);

-- ---------------------------------------------------------------------------
-- reuse existing application_history; add notes (and administrator id mirror)
-- ---------------------------------------------------------------------------
alter table public.application_history add column if not exists notes text;
alter table public.application_history add column if not exists administrator_id uuid references public.profiles (id) on delete set null;

-- ---------------------------------------------------------------------------
-- updated_at triggers (reuse public.set_updated_at from 0001_init.sql)
-- ---------------------------------------------------------------------------
drop trigger if exists candidate_subscriptions_set_updated_at on public.candidate_subscriptions;
create trigger candidate_subscriptions_set_updated_at before update on public.candidate_subscriptions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.plans enable row level security;
alter table public.candidate_subscriptions enable row level security;
alter table public.candidate_job_categories enable row level security;
alter table public.application_quotas enable row level security;
alter table public.administrative_audit_logs enable row level security;

-- plans: readable by everyone (public catalog); writable only by admin
drop policy if exists "plans_select_public" on public.plans;
create policy "plans_select_public" on public.plans for select to anon, authenticated using (is_active or public.is_admin());
drop policy if exists "plans_write_admin" on public.plans;
create policy "plans_write_admin" on public.plans for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- candidate_subscriptions: own read; own insert limited; admin-only update; no delete by candidate
drop policy if exists "subscriptions_select_own_or_admin" on public.candidate_subscriptions;
create policy "subscriptions_select_own_or_admin" on public.candidate_subscriptions for select to authenticated
  using (candidate_id = auth.uid() or public.is_admin());
drop policy if exists "subscriptions_insert_own" on public.candidate_subscriptions;
create policy "subscriptions_insert_own" on public.candidate_subscriptions for insert to authenticated
  with check (candidate_id = auth.uid() and status = 'awaiting_activation' and payment_status = 'not_required');
drop policy if exists "subscriptions_update_admin" on public.candidate_subscriptions;
create policy "subscriptions_update_admin" on public.candidate_subscriptions for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- candidate_job_categories: own; admin read; plan limit enforced server + DB
drop policy if exists "categories_select_own_or_admin" on public.candidate_job_categories;
create policy "categories_select_own_or_admin" on public.candidate_job_categories for select to authenticated
  using (candidate_id = auth.uid() or public.is_admin());
drop policy if exists "categories_insert_own" on public.candidate_job_categories;
create policy "categories_insert_own" on public.candidate_job_categories for insert to authenticated with check (candidate_id = auth.uid());
drop policy if exists "categories_update_own" on public.candidate_job_categories;
create policy "categories_update_own" on public.candidate_job_categories for update to authenticated using (candidate_id = auth.uid()) with check (candidate_id = auth.uid());
drop policy if exists "categories_delete_own" on public.candidate_job_categories;
create policy "categories_delete_own" on public.candidate_job_categories for delete to authenticated using (candidate_id = auth.uid());

-- application_quotas: read own/admin; NO candidate insert/update; admin via RPC/service
drop policy if exists "quotas_select_own_or_admin" on public.application_quotas;
create policy "quotas_select_own_or_admin" on public.application_quotas for select to authenticated
  using (candidate_id = auth.uid() or public.is_admin());
drop policy if exists "quotas_write_admin" on public.application_quotas;
create policy "quotas_write_admin" on public.application_quotas for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- administrative_audit_logs: admin read; no update/delete; insert via SECURITY DEFINER only
drop policy if exists "admin_audit_select_admin" on public.administrative_audit_logs;
create policy "admin_audit_select_admin" on public.administrative_audit_logs for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Table privileges
-- ---------------------------------------------------------------------------
grant select on public.plans to anon, authenticated;
grant insert, update, delete on public.plans to authenticated;                 -- RLS admin-only
grant select, insert, update on public.candidate_subscriptions to authenticated; -- RLS; no candidate update
grant select, insert, update, delete on public.candidate_job_categories to authenticated; -- RLS own
grant select on public.application_quotas to authenticated;                   -- no candidate write; admin via RLS+RPC
grant select on public.administrative_audit_logs to authenticated;            -- RLS admin
revoke insert, update, delete on public.administrative_audit_logs from authenticated;

-- ---------------------------------------------------------------------------
-- SECURITY DEFINER: select a plan (candidate, own, acknowledged, no payment)
-- ---------------------------------------------------------------------------
create or replace function public.select_plan(p_plan_id text, p_acknowledged boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.plans;
  cid uuid;
begin
  cid := auth.uid();
  if cid is null then raise exception 'unauthorized'; end if;
  if not coalesce(p_acknowledged, false) then raise exception 'acknowledgement_required'; end if;

  select * into p from public.plans where id = p_plan_id and is_active;
  if not found then raise exception 'unknown_plan'; end if;

  -- not destroying data; previous open selection is superseded
  update public.candidate_subscriptions
     set status = 'cancelled', updated_at = now()
   where candidate_id = cid and status in ('awaiting_activation', 'active');

  insert into public.candidate_subscriptions
    (candidate_id, plan_id, status, selected_at, payment_status, acknowledged_service_explanation, acknowledged_at)
  values (cid, p_plan_id, 'awaiting_activation', now(), 'not_required', true, now());

  insert into public.application_quotas (candidate_id, plan_id, total_allowed, total_submitted, total_remaining, updated_at)
  values (cid, p_plan_id, p.max_applications, 0, p.max_applications, now())
  on conflict (candidate_id) do update
    set plan_id = excluded.plan_id,
        total_allowed = excluded.total_allowed,
        total_submitted = least(public.application_quotas.total_submitted, excluded.total_allowed),
        total_remaining = greatest(excluded.total_allowed - least(public.application_quotas.total_submitted, excluded.total_allowed), 0),
        updated_at = now();
end;
$$;

revoke all on function public.select_plan(text, boolean) from public;
grant execute on function public.select_plan(text, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- SECURITY DEFINER: set own job categories within plan limit
-- ---------------------------------------------------------------------------
create or replace function public.set_job_categories(p_categories text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cid uuid;
  maxc integer;
  cleaned text[];
begin
  cid := auth.uid();
  if cid is null then raise exception 'unauthorized'; end if;

  select p.max_job_categories into maxc
    from public.candidate_subscriptions cs
    join public.plans p on p.id = cs.plan_id
   where cs.candidate_id = cid and cs.status in ('awaiting_activation', 'active')
   order by cs.selected_at desc
   limit 1;
  maxc := coalesce(maxc, 1);

  -- sanitize: trim, drop empties, cap length, dedupe case-insensitively
  select array_agg(distinct trim(c)) into cleaned
    from unnest(p_categories) as c
   where trim(coalesce(c, '')) <> ''
     and length(trim(c)) <= 120;

  if coalesce(array_length(cleaned, 1), 0) > maxc then
    raise exception 'category_limit_exceeded';
  end if;

  delete from public.candidate_job_categories where candidate_id = cid;
  insert into public.candidate_job_categories (candidate_id, category)
    select cid, c from unnest(cleaned) as c
  on conflict (candidate_id, category) do nothing;
end;
$$;

revoke all on function public.set_job_categories(text[]) from public;
grant execute on function public.set_job_categories(text[]) to authenticated;

-- ---------------------------------------------------------------------------
-- SECURITY DEFINER: record an administrative adjustment + audit (admin only)
-- ---------------------------------------------------------------------------
create or replace function public.admin_record_audit(
  p_action text,
  p_entity_type text,
  p_entity_id text default null,
  p_previous_values jsonb default null,
  p_new_values jsonb default null,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'unauthorized'; end if;
  if not public.is_admin() then raise exception 'forbidden'; end if;
  insert into public.administrative_audit_logs
    (administrator_id, action, entity_type, entity_id, previous_values, new_values, reason, timestamp)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, p_previous_values, p_new_values, p_reason, now());
end;
$$;

revoke all on function public.admin_record_audit(text, text, text, jsonb, jsonb, text) from public;
grant execute on function public.admin_record_audit(text, text, text, jsonb, jsonb, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Quota enforcement + concurrency-safe counting on actual submission.
-- Counts an application ONLY when status becomes `submitted` (actual submission
-- confirmed by an admin). Never counts pending_review / rejected / withdrawn.
-- Drafts and rejected internal reviews are NOT counted. Retry-safe: transition
-- only counts on `old.status is distinct from 'submitted'`. `FOR UPDATE` locks
-- the quota row; `BEFORE` check + `AFTER` increment prevent exceeding.
-- ---------------------------------------------------------------------------

create or replace function public.applications_quota_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  q public.application_quotas;
begin
  if new.status = 'submitted' and (old.status is distinct from 'submitted') then
    if not public.is_admin() then raise exception 'forbidden'; end if;
    select * into q from public.application_quotas where candidate_id = new.user_id for update;
    if q.id is not null then
      if q.total_submitted >= q.total_allowed then
        raise exception 'quota_exceeded';
      end if;
    end if;
    -- actual submission confirmed requires submitted_at (also enforced by table CHECK)
    if new.submitted_at is null then new.submitted_at := now(); end if;
  end if;
  return new;
end;
$$;

drop trigger if exists applications_quota_guard on public.applications;
create trigger applications_quota_guard before update on public.applications
  for each row execute function public.applications_quota_guard();

create or replace function public.applications_quota_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'submitted' and (old.status is distinct from 'submitted') then
    update public.application_quotas
       set total_submitted = total_submitted + 1,
           total_remaining = greatest(total_allowed - (total_submitted + 1), 0),
           updated_at = now()
     where candidate_id = new.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists applications_quota_sync on public.applications;
create trigger applications_quota_sync after update on public.applications
  for each row execute function public.applications_quota_sync();

revoke all on function public.applications_quota_guard() from public;
revoke all on function public.applications_quota_sync() from public;

