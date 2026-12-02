-- Reachly security hardening (Fase 3 / REACHLY Â§6,Â§11)
-- ---------------------------------------------------------------------------
-- ADDITIVE, NON-DESTRUCTIVE. Safe to apply on top of 0001_init.sql.
-- - Does NOT modify or drop existing tables, policies, grants, data or functions.
-- - Adds an append-only administrative audit log + a SECURITY DEFINER inserter.
--
-- NOTE (honest): this migration alone does NOT yet restrict column-level
-- updates on profiles/consents/notifications/resumes (see SECURITY_AUDIT.md
-- SEC-014). Those require care because the Next.js server uses the
-- `authenticated` role with the user's JWT (not `service_role`) and relies on
-- server-side validation + server actions. A safe column-level lock-down needs
-- BEFORE UPDATE triggers + SECURITY DEFINER RPCs and pgTAP RLS tests against a
-- staging project; intentionally NOT applied here without verification.
-- ---------------------------------------------------------------------------

-- Administrative / security audit log (append-only).
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  actor_id uuid references auth.users (id) on delete set null,
  target_table text,
  target_id text,
  outcome text not null default 'success' check (outcome in ('success', 'failure', 'denied')),
  -- Never store passwords, access tokens, API keys, full sensitive documents, or CV contents.
  metadata jsonb not null default '{}'::jsonb,
  correlation_id text,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index if not exists audit_logs_event_idx on public.audit_logs (event_type, created_at desc);

alter table public.audit_logs enable row level security;

-- Admins can read; nobody can update/delete; inserts only via record_audit_event.
drop policy if exists "audit_logs_select_admin" on public.audit_logs;
create policy "audit_logs_select_admin"
  on public.audit_logs for select
  to authenticated
  using (public.is_admin());

grant select on public.audit_logs to authenticated;
revoke insert, update, delete on public.audit_logs from authenticated;
revoke all on public.audit_logs from anon;

-- SECURITY DEFINER inserter; safe search_path; re-derives actor from auth.uid().
create or replace function public.record_audit_event(
  p_event_type text,
  p_target_table text default null,
  p_target_id text default null,
  p_outcome text default 'success',
  p_metadata jsonb default '{}'::jsonb,
  p_correlation_id text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_event_type is null or length(trim(p_event_type)) = 0 then
    raise exception 'event_type required';
  end if;

  insert into public.audit_logs (
    event_type, actor_id, target_table, target_id, outcome, metadata, correlation_id
  )
  values (
    left(trim(p_event_type), 200),
    auth.uid(),
    nullif(left(coalesce(p_target_table, ''), 200), ''),
    nullif(left(coalesce(p_target_id, ''), 400), ''),
    coalesce(nullif(p_outcome, ''), 'success'),
    coalesce(p_metadata, '{}'::jsonb),
    nullif(left(coalesce(p_correlation_id, ''), 200), '')
  );
end;
$$;

revoke all on function public.record_audit_event(text, text, text, text, jsonb, text) from public;
grant execute on function public.record_audit_event(text, text, text, text, jsonb, text) to authenticated;

