-- Admin-only flag: purchased application quota has been fully sent.
alter table public.candidate_subscriptions
  add column if not exists applications_completed boolean not null default false;

create index if not exists candidate_subscriptions_applications_completed_idx
  on public.candidate_subscriptions (applications_completed);
