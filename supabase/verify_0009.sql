-- Verification for 0009_column_level_security.sql (run in Supabase SQL editor on staging).
-- Read-only checks. Does NOT modify data. Run after applying 0009.

-- 1. Triggers installed
select tgname, tgrelid::regclass as table
from pg_trigger
where tgname in (
  'protect_profile_columns','protect_notification_columns','enforce_max_job_categories'
)
order by 1;

-- 2. Functions are SECURITY DEFINER + safe search_path + not PUBLIC
select p.proname, p.prosecdef as security_definer,
       p.proconfig as config
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname='public'
  and p.proname in (
    'protect_profile_columns','protect_notification_columns','enforce_max_job_categories',
    'protect_profile_columns'
  );

-- has_function_privilege PUBLIC check (expect false)
select has_function_privilege('public','public.protect_profile_columns()','EXECUTE') as public_can_execute;
select has_function_privilege('public','public.protect_notification_columns()','EXECUTE') as public_can_execute;
select has_function_privilege('public','public.enforce_max_job_categories()','EXECUTE') as public_can_execute;

-- 3. CHECK constraints present (NOT VALID until you run VALIDATE)
select conname, pg_get_constraintdef(oid) as def
from pg_constraint
where conrelid='public.resumes'::regclass
  and conname in ('resumes_mime_pdf','resumes_file_size_bounds','resumes_storage_own_folder');

-- 4. candidate_subscriptions insert policy
select polname, pg_get_expr(polwithcheck, polrelid) as with_check
from pg_policy
where polrelid='public.candidate_subscriptions'::regclass and polname='subscriptions_insert_own';

-- 5. Non-admin mass-assignment test (run as an authenticated non-admin in a txn; expect ERROR, then rollback):
-- begin;
--   set local role authenticated;
--   set local request.jwt.claims = '{"sub":"<non-admin-uuid>","role":"authenticated"}';
--   update public.profiles set os_number='99999999' where id='<non-admin-uuid>';  -- expect: cannot change profiles.os_number
-- rollback;

-- 6. Validate checks after inspecting existing data (separate, explicit step):
-- alter table public.resumes validate constraint resumes_mime_pdf;
-- alter table public.resumes validate constraint resumes_file_size_bounds;
-- alter table public.resumes validate constraint resumes_storage_own_folder;
