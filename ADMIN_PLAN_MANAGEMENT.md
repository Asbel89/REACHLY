# ADMIN_PLAN_MANAGEMENT.md — REACHLY

`/admin/plans` — **Plans & Packages.** `requireAdmin` + `isAdmin` + RLS + `SECURITY DEFINER`. 

## Overview
Total Starter / Premium / Premium+; applications submitted; awaiting review; successfully submitted; remaining across active packages. (total awaiting successfully etc). 

## Per candidate
View candidate + plan; filter by plan; category selections; total allowed; submitted; remaining; **activation status**; payment status; review application activity; **suspend/deactivate package**; **record administrative adjustments with reason.** 

## Actions (`src/actions/admin-plans.ts` + `admin_record_audit`)
- `adminSetCandidatePlanAction` assign/change plan. 
- `adminAdjustQuotaAction` `total_allowed`/`total_submitted` + **reason required**. 
- `adminSetPackageStatusAction` `active|suspended|cancelled|expired|awaiting_activation`. 
**Never** allow quota/plan changes without **`administrative_audit_logs`** (`admin_record_audit`, `previous_values`,`new_values`,`reason`,`administrator_id`,`timestamp`,`entity_type`,`entity_id`,`action`). 

## Application workflow (admin)
`createApplicationAction` (require `profile_status=submitted`, active `consents`, **plan**, resume own; `pending_review`). `updateApplicationStatusAction` admin; `canTransition`; `submitted` only after **actual submission confirmed** + `submitted_at`; `applications_quota_guard` quota; `application_history` + `notes` + `created_by`; notify; **admin audit**. `addApplicationNoteAction`. **`applications_update_admin`.** Candidate can't. `submitted` triggers quota once. 

## Plan status & payment
`payment_status='not_required'` default; payment disabled. `PAYMENT_ACTIVATION_ENABLED`. `LEGAL_ACTIVATION_CHECKLIST.md`. 

## Security
admin-only; audit; no candidate self-service quota; no unauthorized package assignment. 

*See `ACCESS_CONTROL_MATRIX.md`, `SECURITY_AUDIT.md`.*
