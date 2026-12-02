# PLAN_SELECTION_FLOW.md — REACHLY

## Step 1 — Registration
`registerAction` → Supabase Auth → `handle_new_user` `profile_status='draft'`. No plan; no payment; no admin role. 

## Step 2 — Professional profile
`/onboarding`: full name, email, phone, current location, **employment eligibility** (`work_authorization`), **CV upload**, professional experience, education, **English proficiency** (`english_level`), **availability**, **preferred work schedule** (`employment_types`), **desired job categories** (`preferred_positions` + `candidate_job_categories`). `submitOnboarding` (`profile_status='submitted'`, `consents`, resume `is_current`). 

## Step 3 — Plan selection
`/pricing`. Title **"Choose the plan that fits your job search."** Subtitle **"Select how many job categories and applications you want REACHLY to manage for you."** 
Cards STARTER €5 (1/10), PREMIUM €10 (5/55) "Most Popular", PREMIUM+ €15 (10/110); features; select button; responsive/premium; no fake testimonials/logos/stats. Human-reviewed section. Legal gate. **One-time, not recurring. Payment not active.** 
Candidate picks plan + **acknowledges** service explanation + legal note. `selectPlanFormAction`→`select_plan` RPC. 

## Step 4 — Plan confirmation
`/pricing/confirm`. Selected plan + features + limits + `payment_status` + **status `Awaiting activation`**. **Not paid; no payment; no activation.** Human-reviewed notice + legal gate. 

## Job categories
`/dashboard/plan/categories`. `JobCategoryPicker`. frontend + backend limit (`enforceCategoryLimit`, `set_job_categories`, `max_job_categories`, `category_limit_exceeded`). clear message. 

## Candidate `My Plan` + `Application Activity`
`/dashboard/plan` + section on `/dashboard`. My Plan: current plan, price, max categories, selected categories, total allowance, submitted, remaining, status, `ProgressBar`. Application Activity: submitted, company, job title, submission date, status, recruiter response if available. **Real DB; no fake records.** Human-reviewed notice. 

## After confirmation
Candidate can't bypass: server re-checks `candidate_subscriptions`, plan limits, `application_quotas`, `consents`, `profile_status`, `isAdmin`. 

## Payment (disabled)
`PAYMENT_ACTIVATION_ENABLED` server-only default false. `LEGAL_ACTIVATION_CHECKLIST.md`. No automatic renewals. 
