# DATABASE_MIGRATIONS.md — REACHLY

## Existing (unchanged)
- `supabase/migrations/0001_init.sql` — schema, RLS, grants, `SECURITY DEFINER`, `handle_new_user`, `withdraw_*`, bucket `resumes`, realtime. **Not modified.**
- `supabase/migrations/0002_security_hardening.sql` — additive `audit_logs` + `record_audit_event`. **Not modified.**

## New (this feature)
### `supabase/migrations/0003_subscription_plans.sql` — additive, non-destructive
- **plans** `(id,name,price_eur,max_job_categories,max_applications,is_active,created_at)`; seed `starter`5/1/10, `premium`10/5/55, `premium_plus`15/10/110 `ON CONFLICT DO NOTHING`. RLS read; admin write. 
- **candidate_subscriptions** `(id,candidate_id,plan_id,status[awaiting_activation|active|suspended|cancelled|expired],selected_at,activated_at,expires_at NULL,payment_status[not_required|pending|paid|failed|refunded],acknowledged_service_explanation,acknowledged_at,created_at,updated_at)`. RLS own read/insert limited; admin update; `candidate_subscriptions_one_open`. 
- **candidate_job_categories** `(id,candidate_id,category,created_at)` unique. RLS own; admin read. 
- **application_quotas** `(id,candidate_id UNIQUE,plan_id,total_allowed,total_submitted,total_remaining,updated_at)`. RLS own read; admin; **no candidate write**. 
- **administrative_audit_logs** `(id,administrator_id,action,entity_type,entity_id,previous_values,new_values,reason,timestamp)`. RLS admin read; append-only; **no update/delete**; `admin_record_audit`. 
- `application_history` + `notes`. 
- **SECURITY DEFINER RPCs** `select_plan`, `set_job_categories`, `admin_record_audit`, `applications_quota_guard`, `applications_quota_sync`. `set search_path=public`, `revoke`, `auth.uid()`, `is_admin()`. 
- **Quota triggers** `applications_quota_guard`(BEFORE)+`applications_quota_sync`(AFTER) on `applications`. `FOR UPDATE`. `submitted` once. 

## Applying
`supabase db push` or paste `0003...sql`. Apply on `0001`+`0002`. **Staging first; pgTAP RLS; synthetic data; NOT applied here; no production data touched; no drops.** 

## `.env`
`PAYMENT_ACTIVATION_ENABLED=false`. Not `NEXT_PUBLIC_`. 

## Reverting
Additive; can drop new tables/functions in a later migration if ever needed (not provided; no destructive). 

*NOT applied in this environment; no real DB access; verify `supabase/verify.sql` + new pgTAP.*
