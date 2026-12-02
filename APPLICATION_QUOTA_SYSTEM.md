# APPLICATION_QUOTA_SYSTEM.md — REACHLY

## Model
One-time package → `application_quotas`. Fields: `id`,`candidate_id`(unique),`plan_id`,`total_allowed`,`total_submitted`,`total_remaining`,`updated_at`.
- `total_allowed` = `plans.max_applications` (STARTER 10 / PREMIUM 55 / PREMIUM+ 110). 
- `total_submitted` counts **actual submissions confirmed**. 
- `total_remaining` = `max(total_allowed - total_submitted, 0)`. 
- `total_pending` **tracked** via counts (`pending_review`,`approved`,`approved_for_submission`→`approved`), not by inflating `total_submitted`. 

## Counting rules (exact)
- **Count** an application when `status` becomes `submitted` (`submitted_at` set; actual submission to employer confirmed by admin). Also `viewed_confirmed`,`response_received`,`interview_scheduled` are downstream of `submitted` and already counted once. 
- **Never** count draft, `pending_review`, `approved`, rejected internal review (`rejected`), `withdrawn`. 
- **No double counting on retry:** `applications_quota_sync` triggers only on `old.status IS DISTINCT FROM 'submitted'`. `applications_quota_guard` re-checks. `ON CONFLICT`. **Idempotency** (`p_idempotency_key` concept; retry-safe transitions). 
- **`submitted_at` required** for `submitted` (table `applications_submitted_at_check` + trigger). 

## Concurrency safety
**Server-side DB transactions + `SECURITY DEFINER` + row locks.** `applications_quota_guard` `BEFORE UPDATE ... FOR UPDATE` on `application_quotas` (`candidate_id`) + `total_submitted >= total_allowed → raise 'quota_exceeded'`. `applications_quota_sync` `AFTER UPDATE`. `FOR UPDATE`. `pg_advisory_xact_lock` concept. `UNIQUE`. **Candidates cannot modify `application_quotas`.** 

## Workflow & statuses
Candidate selects plan → profile → categories → `pending_review` → human review `approved`→ **manually submitted** → `submitted` (actual) → `response_received`/`interview_scheduled`/`rejected`. `rejected` internal review not counted. `withdrawn`. `requires_review`. Suggested mapping in `src/lib/plans.ts`. **`submitted` ≠ `approved`.** `application_history` + `notes`. 

## Admin adjustments
Only admin. **Every change to `total_allowed`/`total_submitted`/`total_remaining` creates `administrative_audit_logs`** (`admin_record_audit`; `reason`; `previous_values`;`new_values`;`administrator_id`;`timestamp`). `adminAdjustQuotaAction`. `applications_quota_*` recompute `total_remaining`. 

## Preserved
Drafts/rejected/withdrawn not counted. No automatic reset. No recurring reset. No payment. `application_history` reused + `notes`. `submitted` rules preserved. 
