# PRICING_PLANS.md — REACHLY

Brand **REACHLY**. **One-time packages, NOT recurring subscriptions. No automatic monthly renewals.** Prices EUR. **Payment processing disabled; not active until legal/payment approval.** No payment is simulated. **No guarantees** of job offers/interviews/responses.

## Plans
| Plan | Price | Max job categories | Max applications | Notes |
|---|---|---|---|---|
| **STARTER** | €5 | 1 | 10 | Human review; real recruiters/companies; tracking; email response tracking when configured. |
| **PREMIUM** | €10 | 5 | 55 | "Most Popular". Same + multi-category. |
| **PREMIUM+** | €15 | 10 | 110 | Same + **priority in internal review queue, if operationally feasible**. |

Source of truth: DB `plans` (seeded `starter`,`premium`,`premium_plus`) + `src/lib/plans.ts`. Limits enforced **server-side + DB**, never only frontend.

## Common features (all plans)
- **Human review before every application submission.** Applications not sent blindly / no automated mass submissions. Manually reviewed by team before submission to real recruiters/companies. Matched to profile.
- Applications submitted to real recruiters/companies. **Only real records; nothing invented.**
- Tracking in candidate dashboard. Email response tracking **when email integration is configured**.
- `payment_status='not_required'`; `status='awaiting_activation'`. 

## Job categories
See `JOB_CATEGORY_EXAMPLES`. Limit per plan. Frontend + backend validation. Message when limit reached. `candidate_job_categories`. 

## Payment & legal gate
**NOT recurring.** `PAYMENT_ACTIVATION_ENABLED` server-only default `false`. **Must not** be `NEXT_PUBLIC_`. **Legal:** paid candidate-facing job application service must not be commercially activated until **qualified Irish legal advice** confirms lawful + **employment agency licensing / fee restrictions** identified. `LEGAL_ACTIVATION_CHECKLIST.md`. Candidate must **acknowledge service explanation** before any future payment. No `submitted` payment. 

## Human-reviewed copy (required)
> **Every application is reviewed by a real person.**
> At REACHLY, applications are not sent blindly or through automated mass submissions. Each application is manually reviewed by our team before being submitted to real recruiters and companies. We focus on matching your professional profile with relevant job opportunities. Please note: Purchasing a plan does not guarantee job offers, interviews or responses from employers. The number of applications included in your plan represents the maximum number of applications we will prepare and submit, subject to your profile, suitability and available opportunities.

Shown: under pricing cards; confirmation; dashboard; terms. No "guaranteed interviews/employment/responses." 

## `application_method` vs plan
Plans don't auto-submit. `application_method` (how applied) recorded by admin; `submitted` only after actual submission confirmed. 

*See `APPLICATION_QUOTA_SYSTEM.md`, `DATABASE_MIGRATIONS.md`, `LEGAL_ACTIVATION_CHECKLIST.md`.*
