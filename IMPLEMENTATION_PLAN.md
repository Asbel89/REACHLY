# IMPLEMENTATION_PLAN.md — REACHLY subscription plans & application quota

Brand: **REACHLY**. One-time packages, **not** recurring subscriptions. **Payment disabled.** **Legal gate.**

## Audit summary (inspected before changes)
- Next.js 15 + React 19 + TS strict; Supabase Auth + Postgres + RLS + Storage; existing `src/lib/auth` (`requireUser`/`requireAdmin`/`isAdmin`); `src/lib/supabase/{server,client,middleware}`; Zod; `src/actions/*`; `src/app/(auth)`, `/onboarding`, `/dashboard`, `/admin`, `/pricing`(new); `profiles`,`professional_profiles`,`resumes`,`applications`,`application_history`,`application_notes`,`consents`,`notifications`,`user_roles`,`audit_logs`,`administrative_audit_logs`(new),`plans`(new),`candidate_subscriptions`(new),`candidate_job_categories`(new),`application_quotas`(new); design system `src/components/ui`; security hardening already in place (RLS, no service_role, safe redirects, headers, etc.). **Nothing rebuilt; nothing deleted.**
- Onboarding (`submitOnboarding`) sets `profile_status='submitted'`; currently wizard→`/dashboard`. **Changed:** →`/pricing`. Desired categories currently `preferred_positions`/`preferred_industries`; **added** `candidate_job_categories`.
- Applications created by admin (`createApplicationAction`, `pending_review`); status flow `canTransition`; `applications_submitted_at_check`; `submitted` only admin + `submitted_at`. **Reused;** added quota triggers. No payments exist.

## Integration points
1. **Step1** registration `registerAction`. 
2. **Step2** `submitOnboarding`. 
3. **Step3** `/pricing`. 
4. **Step4** `select_plan` RPC → `/pricing/confirm`. 
5. categories `set_job_categories` RPC. 
6. application `createApplicationAction` (require plan+consent+submitted). 
7. status `updateApplicationStatusAction` (admin; `submitted` triggers quota; audit). 
8. quota `applications_quota_guard` + `applications_quota_sync`. 
9. admin `/admin/plans`. 

## Phases
1. additive migration `0003`. 2. `src/lib/plans*`. 3. `src/actions/subscriptions.ts`,`admin-plans.ts`. 4. pages `/pricing`,`/pricing/confirm`,`/dashboard/plan`,`/dashboard/plan/categories`,`/admin/plans`. 5. wizard→`/pricing`. 6. dashboard+terms notice. 7. tests. 8. docs.

## Security
RLS deny-default; candidate can't modify plan/quota/submitted; admin-only writes + `admin_record_audit`; `SECURITY DEFINER` + `search_path` + `revoke` + `auth.uid()`; `FOR UPDATE` + retry-safe + `ON CONFLICT`; **no service_role frontend**; `PAYMENT_ACTIVATION_ENABLED` server-only default false; no `NEXT_PUBLIC_` secret; `applications_quota_guard`. 

## Not built
Payment processing; recurring; auto-submit; real employer submission automation; email integration (notice only when configured); legal sign-off. 
