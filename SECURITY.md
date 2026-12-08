# REACHLY — Security Documentation

> **Scope & honesty.** This document describes the security architecture and
> hardening **implemented in this repository**, plus **remaining risks** and
> **required external configuration**. It is not a claim of 100% immunity. No
> website can be guaranteed immune to attack; we implement defense-in-depth and
> verify what we can. Items that require Supabase/Vercel/operator configuration
> are explicitly listed. "Fixed" here means "implemented in code + verified with
> tests/build where stated"; database migration `0009` must still be applied and
> verified on a staging project.

- Platform: **REACHLY**, Next.js 15 (App Router, Server Actions, React 19),
  **Supabase** (Postgres + Auth + Storage + RLS), deployed on **Vercel**.
- App database access runs as the `authenticated` Postgres role with the user's
  JWT. **`service_role` is never used; no `service_role` key exists in app
  code.** RLS is the real boundary; app-layer checks are defense-in-depth.
- **No payment processing is implemented.** One-time plans are recorded;
  `payment_status` is set by an admin; settlement is manual via WhatsApp. The
  `stripe` package + `src/lib/stripe.ts` are **unused scaffolding**;
  `PAYMENT_ACTIVATION_ENABLED` (server-only, default `false`) is currently a
  no-op. No card data is collected; no payment webhook exists. **No
  `payment_status='paid'` can be self-granted.**

---

## 1. Security architecture

```
Browser (React, no session token readable)
  │  https only; httpOnly+secure+SameSite=Lax cookies; no token in localStorage
  ▼
Next.js middleware (src/middleware.ts → src/lib/supabase/middleware.ts)
  │  per-request CSP nonce; httpOnly session cookies; Supabase session refresh
  │  (server-side `auth.getUser()`, never trusts client claims); route guards
  ▼
Next.js Server Actions + Route Handlers (src/actions, src/app/api)
  │  zod validation; server-side authz (`getCurrentUser`,`isAdmin`);
  │  rate limiting; no raw SQL; parameterized Supabase queries; safe errors
  ▼
Supabase Postgres (RLS on ALL 16 tables; SECURITY DEFINER RPCs; column locks)
  │  `public.is_admin()`; `search_path=public`; append-only audit logs
  ▼
Supabase Storage (private buckets `resumes`,`application-files`; PDF-only; 5MB;
  │  folder-scoped RLS; short-lived signed URLs; forced download)
  ▼
Supabase Auth (email verification; secure reset; rate limits; optional MFA/aal2)
```

### Trust boundaries
- **Untrusted input:** all form fields, API params, file uploads, `next`
  redirects, headers (`x-forwarded-for`), `Origin`, Supabase `user_metadata`.
  Never trusted for authorization. `safeRedirectPath()` blocks open redirects.
- **Untrusted storage paths:** never accept client `storage_path`; server
  generates randomized keys; own-folder RLS + DB `CHECK`.
- **No service_role:** privilege escalation requires compromising a real admin
  Supabase account (mitigated by admin-only checks + optional MFA/aal2 + audit).

---

## 2. Authentication & session protection

- **Supabase Auth**; credentials never stored/logged by app. Email lowercased.
- **Server-side verification:** `supabase.auth.getUser()` (network call) on
  every request; **never `getSession()` trust / never local JWT trust**;
  fail-closed (`getCurrentUser` → `null`; `isAdmin` → `false`).
- **httpOnly session cookies:** `cookieOptions` + `setAll` force
  `httpOnly:true, secure:prod, sameSite:'lax', path:'/'`. Session token is **not
  readable by JavaScript**. `reachly_locale` is non-sensitive. No auth token in
  `localStorage`. (Live Realtime degrades to periodic `router.refresh()`
  fallback because the browser client can't read an httpOnly token; see
  Remaining risks.)
- **No `getClaims` trust**; roles come only from `public.user_roles`, re-checked
  server-side + DB `is_admin()`.
- **PKCE** flow (`@supabase/ssr`). `/auth/callback` `exchangeCodeForSession` /
  `verifyOtp`; `OTP_TYPES` allowlist; `safeRedirectPath`.
- **Secure password reset:** `resetPasswordForEmail`; always generic response
  (anti-enumeration); `updatePasswordAction`; `safeRedirectPath`.
- **Email verification** required (Supabase config; `email not confirmed`
  handled). Recommended Supabase setting, not verifiable from repo.
- **Session revocation:** `signOut()` global; `signOut({scope:'others'})` after
  password change/reset; `updatePassword` + `changePassword` require
  **re-authentication with current password**; `signOut` errors surfaced where
  possible. (See remaining risks re: session listing.)
- **`/admin/sessions` is a placeholder**; no app-level session store. Supabase
  JWT `exp` + refresh rotation + `signOut` govern validity. `REQUIRE_ADMIN_MFA`
  (optional) adds `aal2`.
- **MFA for admins (optional, default OFF):** `REQUIRE_ADMIN_MFA=true` ⇒
  `requireAdmin()` requires `mfa.getAuthenticatorAssuranceLevel().currentLevel
  === 'aal2'`. **Must enable Supabase MFA (TOTP) + enrol admins first**, else
  admins are locked out. Admin **server actions** (`adminContext`, `adminCtx`
  in admin/admin-plans/admin-application-file) re-check `isAdmin` **and**, when
  `REQUIRE_ADMIN_MFA=true`, `aal2`. **Still not `aal2`-gated:** admin checks in
  `/api/*` and the **DB `public.is_admin()`** (checks `user_roles`, not `aal`);
  an `aal1` admin could call Supabase directly. **Full DB-level `aal2`** needs
  `is_admin()` to also require `coalesce(auth.jwt()->>'aal','aal1')='aal2'`
  when enabled. Not enabled by default; unverified against a live
  MFA-enabled Supabase project.

### Password policy
- Server-side **zod** (not just client): min **8**, max **72** (bcrypt bound),
  match; login `.max(254)` email / `.max(72)` password; register `.max(120)`
  name. **No complexity rule in app.** Recommend Supabase Auth password policy +
  leaked-password protection + `passwordRequirements`. (App schema unchanged to
  avoid breaking existing users; verify Supabase server policy separately.)

### Rate limiting (brute force / credential stuffing / API abuse)
- New `src/lib/rate-limit.ts` in-memory limiter, applied to **`loginAction`**
  (5/email + 30/IP / 15min; counter reset on success), **`registerAction`**
  (3/email + 10/IP / hour), **`forgotPasswordAction`** (3/email + 10/IP / hour;
  still generic response), **`updatePasswordAction`** (5 / 15min),
  **`changePasswordAction`** (5 / 15min).
- **Caveat:** per-instance in-memory. On serverless, limits are per-instance.
  **Production hardening required:** shared store (Upstash Redis / Vercel KV /
  Supabase `rate_limits` + `SECURITY DEFINER` RPC) + **CAPTCHA/Turnstile** +
  **Supabase Auth rate limits** + WAF. API routes should be rate-limited in
  production. Fails **open** on limiter error; never logs secrets.
- **No app-level admin-action rate limit** yet; admin is trusted + audited.

### Account enumeration
- Reset: always `auth.resetSent`. Register: `checkEmail` on already-registered.
- Login returns `auth.invalidCredentials` generically **but** distinguishes
  `auth.emailNotConfirmed` + `rateLimited` (see remaining risks; recommend
  uniform response + Supabase confirm-email ON + rate limit).

---

## 3. Authorization / Access control

- **Every protected endpoint re-checks server-side.** No frontend-only
  protection. No `service_role`.
- `requireUser()`; `requireAdmin()`; `isAdmin()` reads `user_roles.role='admin'`.
- **Admin (`/admin` + all admin server actions):** `requireAdmin()` on
  **every** admin page + layout; `adminCtx`/`adminContext` re-`isAdmin()`;
  DB `public.is_admin()`. **Admin role cannot be self-granted**; `user_roles`
  has no `authenticated` write grant + no write policy. Only `role='admin'`.
  `src/lib/rbac.ts` is **unused** (documents future granular roles; not enforced).
- **Candidate data isolation:** `.eq(user_id=auth.uid())` + RLS `own/admin`;
  `/api/application-file` re-`isAdmin()` for cross-user; `/api/resumes/[id]`
  relies on `resumes` RLS + own/admin; storage own-folder + admin.
- **Application status:** candidates can't set; admin-only `applications`
  insert/update + `withdraw_application` (own + allowed states) +
  `canTransition` + DB quota triggers; no mass-assignment of `status`.
- **Mass assignment (BOPLA) mitigation:**
  - App layer picks explicit columns; no `...formData`.
  - DB migration **`0009_column_level_security.sql`** (additive; **apply on
    staging + verify** `supabase/verify_0009.sql` + pgTAP):
    - `profiles` BEFORE UPDATE trigger: non-admin can't change
      `id`/`os_number`/`created_at`.
    - `notifications` BEFORE UPDATE trigger: non-admin only `is_read`.
    - `resumes` CHECK `mime_type='application/pdf'`, `0<file_size<=5MB`,
      `split_part(storage_path,'/',1)=user_id::text` (NOT VALID + validate).
    - `candidate_subscriptions` insert restricted (no seed `paid`/`active`/
      `applications_completed=true`/`activated_at`; `or is_admin()`).
    - `candidate_job_categories` `max_job_categories` DB trigger.
  - **Remaining:** `profiles.profile_status`, `profiles.email`,
    `consents.*`, `resumes.is_current`, `resumes.storage_path` (own folder
    checked; not restricted vs admin), `candidate_subscriptions` (non-admin
    can insert own `awaiting_activation`; `select_plan` preferred), `os_number`
    admin-editable. Full column lockdown needs `SECURITY DEFINER` RPCs for
    sensitive writes. See Remaining risks.
- **`SECURITY DEFINER` functions:** `set search_path=public`, `revoke all from
  public`, schema-qualified, re-derive `auth.uid()`, re-check `is_admin()`,
  `FOR UPDATE`, `search_path` pinned. `public.is_admin()` recursion-safe.

### Supabase Row Level Security
- **RLS enabled on ALL 16 tables.** `user_roles` read-only. No `using(true)`/
  `with check(true)`. `auth.uid()` scoping. `anon` has no user-data access.
- `applications` admin-only write; `application_*` admin; `notifications`
  admin-insert; `consents` own-insert + `withdraw_consent`; append-only audit.
- **Storage:** `resumes`,`application-files` `public=false`, `file_size_limit
  5242880`, `allowed_mime_types={application/pdf}`, folder `auth.uid()`, admin
  read/write. No `getPublicUrl`. Signed URLs.
- See `supabase/verify.sql`, `supabase/verify_0009.sql`, `supabase/migrations/*`.

---

## 4. CV / file upload security (sensitive PDFs)

`uploadResumeAction` + `adminUploadApplicationFileAction`:
- **PDF-only:** `.pdf` extension **AND** `application/pdf` **AND** `%PDF-`
  magic bytes (`src/lib/pdf.ts`; `validatePdfFile`). Not extension alone.
- **Size:** `MAX 5MB` app + `serverActions.bodySizeLimit=6mb` + Storage
  `file_size_limit=5242880` + DB CHECK. `file.size>0`.
- **Randomized names:** `${uid}/${crypto.randomUUID()}.pdf`; original name only
  for display (`safeFileName`). `upsert:false`. No path traversal.
- **Private bucket**; no public access; **short-lived signed URLs (600s)** for
  resume; `/api/application-file` server-proxy; **`Content-Disposition:
  attachment`**; `Content-Type application/pdf`; `nosniff`; `Cache-Control
  private,no-store`; `CSP default-src 'none'; sandbox`. Folder-scoped RLS +
  `is_admin`. Rollback on partial failure; cleanup old object.
- **RLS-storage independence:** app validation isn't a hard guarantee; DB +
  Storage enforce. Admin PDF check fixed (`AND`→`OR` + magic).
- **Not implemented:** **malware scanning/quarantine** (e.g. ClamAV) +
  **structural PDF sanitization** (JS/embedded/launch removal) + a hardened PDF
  parser + re-render before admin view. `%%EOF` best-effort only. **Sandboxed
  viewer recommended.** Original PDF is served; downstream viewer must sandbox.

---

## 5. API security

- All `/api/*` re-check `getCurrentUser` (401) + `isAdmin`. `/api/application-file`
  `adminFlag` is **not** a grant. No `service_role`.
- **Input validation:** server-side **zod**; **max sizes**; no raw SQL; Supabase
  parameterized; `safeFileName`; `safeRedirectPath`. **`id` re-resolved
  server-side**; no IDOR. `targetUserId` admin-gated.
- **Safe errors:** no stack traces/DB errors/credentials/infra to users;
  `console.error` logs tag + `error.message` only; production Next hides server
  message. No `X-Powered-By`. No `console.log`.
- **Rate limiting** (app) + recommended shared-store/WAF + Supabase.
- **CORS:** no permissive `Access-Control-Allow-*`; same-origin; Next 15
  **Server Actions origin checking**; `form-action` CSP. **Recommend**
  `experimental.serverActions.allowedOrigins` + `NEXT_PUBLIC_SITE_URL` in prod.
- **No public API keys**; `/admin/api` is placeholder; no public admin API.
- Request size limits (server actions 6mb; storage 5MB; zod max; `Content-Length`
  at platform).

---

## 6. CSRF / SSRF / injection

- **CSRF:** SameSite=Lax + Next 15 Server Action **origin checking** + no
  state-changing GET + `form-action`. **No token-based CSRF** (relies on
  SameSite+origin). Recommend `allowedOrigins`. Safe methods don't mutate.
- **SSRF:** no server fetch of user-supplied URLs; `getSiteUrl` rejects local
  origin in prod + `NEXT_PUBLIC_SITE_URL`; `safeRedirectPath`; Supabase
  allowlisted redirects; `emailRedirectTo` server-built. (Contact-page
  `mailto:` is user data, not server-fetched.)
- **SQL injection:** no raw SQL in app; Supabase query builder (parameterized);
  `search_path=public` in definer fns; no `service_role`.
- **XSS:** React escaping; **no `dangerouslySetInnerHTML`**; no unsafe HTML;
  `notification.link`→`safeRedirectPath`; **CSP nonce + `strict-dynamic`**;
  `nosniff`; forced-download files; no inline `<script>`; no client token in
  JS. Third-party scripts: none. (`style-src 'unsafe-inline'` for Tailwind;
  acceptable; XSS-script sink locked.)
- **Clickjacking:** `frame-ancestors 'none'` + `X-Frame-Options: DENY`.
- **Path traversal:** `safeFileName`, server random keys, own-folder RLS +
  `split_part(...)=uid`, `Content-Disposition`.
- **Open redirect:** `safeRedirectPath` + tests; `getSiteUrl`.
- **Mass assignment:** see §3.

---

## 7. Browser / frontend security headers

Verified live (`next build` + `next start` + `curl`):
- **CSP** (per-request **nonce** + **`strict-dynamic`**, **no `unsafe-inline`
  scripts**; `unsafe-eval` dev-only; `default-src 'self'`; `object-src 'none'`;
  `frame-ancestors 'none'`; `frame-src 'none'`; `base-uri 'self'`;
  `form-action 'self' wa.me...`; `connect-src 'self' <supabase>`; `nosniff`
  etc.). `x-nonce` + CSP request headers set for Next. **`'unsafe-inline'
  styles`** retained.
- **HSTS** `max-age=63072000; includeSubDomains; preload`.
- **X-Content-Type-Options: nosniff**. **X-Frame-Options: DENY**.
- **Referrer-Policy: strict-origin-when-cross-origin**.
- **Permissions-Policy** (camera/mic/geo/payment/usb/... off; `fullscreen=
  (self)`,`autoplay=(self)`). **COOP same-origin**, **CORP same-origin**,
  **Origin-Agent-Cluster**. **X-DNS-Prefetch-Control off**. **`poweredByHeader:
  false`**. `Cache-Control` private/no-store for sensitive + `Cache-Control:
  no-store` middleware.
- **Cookies:** `httpOnly`,`secure`,`SameSite=Lax`,`path=/`. No `Domain`. locale
  non-sensitive. No `localStorage` token. No sensitive browser logs.
- **HTTPS** required (Vercel); `upgrade-insecure-requests`. HSTS preload.
- **No unsafe `innerHTML`, no `eval`, no inline event handlers.** (App code.)
- `next.config.eslint.ignoreDuringBuilds=true`; **no `lint` script** — **CI
  must run ESLint**. (Build already typechecks.) `productionBrowserSourceMaps`
  unset.

---

## 8. Payment & financial security

- **No live payment.** No prices trusted from frontend; `isPlanId`+`getPlan`;
  server + `SECURITY DEFINER select_plan` re-read `public.plans` + `is_active`;
  one-time packages; no recurring. No card/CVV; no Stripe checkout; **no
  webhook**. No `service_role`.
- **`payment_status` admin-only** (`not_required/pending/paid/failed/refunded`);
  `applications_completed` admin-only; `application_quotas` admin-only; user
  can't grant paid plan; `applications` submit `is_admin`; `applications_quota
  _guard`.
- `PAYMENT_ACTIVATION_ENABLED` server-only, `=== 'true'`, default false,
  **not `NEXT_PUBLIC_*`**, **currently no-op**. `STRIPE_SECRET_KEY` `server-only`
  + not `NEXT_PUBLIC_*` + not committed + `getStripe` returns null. `LEGAL_GATE`
  documented (not code-enforced). `PRICING_PLANS`/`LEGAL_ACTIVATION_CHECKLIST`.
- **No payment confirmation verification; `paid` is manual admin assertion; no
  duplicate-payment / replay / idempotency for payment; no webhook signature;
  `payment_status='paid'` repeatable; no `paid_at`/reference.** **Before
  enabling payment:** verified Stripe flow + **`constructEvent` signed webhook**
  + **event-id idempotency** + reconcile amount/currency + don't set `paid`
  without verified confirmation + correct misleading `/pricing/confirm` copy +
  no self-grant. See Remaining risks.
- Quota concurrency: `FOR UPDATE`, re-check, `old.status`, `submitted_at`, app
  `.eq(status)`. See `0003`.

---

## 9. GDPR & personal data

- **Data minimization**; collect only needed; **consent** required + recorded
  (`consents`, `policy_version`, `granted_at`, `withdrawn_at`); withdraw/
  re-grant; `withdraw_consent`; app `getActiveConsent`; apps blocked without
  active consent; `POLICY_VERSION`.
- **Access restrictions** RLS; admin-only; no public; CV private; signed URLs.
- **No passwords/tokens/CV contents in logs**; secrets not committed; `.env*`
  ignored; `.env.example` placeholders; no `service_role`.
- **Retention:** `DATA_RETENTION_POLICY.md`. **No app account-deletion
  workflow** + **no personal-data export** implemented (see Remaining risks;
  secure erasure needs `service_role` server-only `auth.admin.deleteUser` +
  storage cleanup + `on delete cascade` review). Privacy/terms pages; contact
  email. **Recommend** implement + legal review.
- Not a complete GDPR legal certification. See `PRIVACY` docs + `LEGAL_*`.

---

## 10. Logging, monitoring, incident response

- **Append-only audit:** `public.administrative_audit_logs` +
  `public.admin_record_audit` (`is_admin`,`auth.uid`); `public.audit_logs` +
  `public.record_audit_event` (`security definer`, append-only; **not app-wired
  for every event**); `application_history`; `application_notes`. Admin read;
  no update/delete. **No passwords/tokens/keys/full CVs in logs.**
- **Admin actions logged** (profile, application create/status, note, plan,
  quota, package, pdf, message...). **Audit currently best-effort**
  (`.catch`/`try{}catch{}`; `rpc` `{error}` not always checked; not atomic with
  mutation; admin **reads**, login, failed authz, downloads not all logged).
  **Recommend** check `error`, transactional RPC, `record_audit_event`.
- **Security event logging:** `console.error` + admin audit + `/admin/logs` +
  `/admin/audit`. **No suspicious-login detection, no rate-limit monitoring,
  no alerting, no SIEM** (recommend + Supabase). **No `localStorage` secrets.**
- **`INCIDENT_RESPONSE.md`** + **`SECURITY_POLICIES.md`** + `SECURITY_AUDIT.md`
  + `SECURITY_ARCHITECTURE.md`. **Incident response** (also `docs/`): contain
  (revoke admin, `signOut`, rotate keys, `REQUIRE_ADMIN_MFA`, disable account),
  preserve append-only logs, don't tamper checks/logs, assess GDPR breach,
  notify. **Backups/recovery:** Supabase PITR/backups (external; `admin/backups`
  placeholder); **restore-test** (recommend). 
- **No sensitive data in client**; no `NEXT_PUBLIC_*` secret; `X-Powered-By`
  off; no stack to user.

---

## 11. Security configuration

**`.env` (never commit real values; `.env*` ignored except `.env.example`):**
- Public: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (anon/publishable; **not**
  service_role), `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_WHATSAPP_NUMBER`
  (not secret).
- Server-only secrets (not `NEXT_PUBLIC_*`, not git, not logs):
  `SUPABASE_SERVICE_ROLE_KEY` (**not used**; if added, server-only),
  `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SUPABASE_JWT_SECRET`.
- `PAYMENT_ACTIVATION_ENABLED=false`, `REQUIRE_ADMIN_MFA=false`,
  `WHATSAPP_NUMBER`, `NEXT_PUBLIC_SITE_URL`, `NODE_ENV`.
- **`.gitignore`** `.env*`, `*.pem`, `.vercel`, etc. **Remove committed
  `VERCEL_OIDC_TOKEN`** from `.env.local` if not using Vercel federation; don't
  sync `.env.local`/`.vercel`. **`@supabase/ssr` + `secure` prod.**
- `next.config`: `poweredByHeader:false`, security headers, CSP, `nosniff`,
  `serverActions.bodySizeLimit`. **`serverActions.allowedOrigins`** recommend.
  **`eslint.ignoreDuringBuilds`** — run lint in CI. **`productionBrowserSource
  Maps` off.**

**Supabase (external, not in repo — REQUIRED for full posture):**
- `service_role` kept secret; **not** in app; RLS on; **`force row level
  security`** consider; column lockdown (0009); apply **all migrations**
  (0001..0009) on staging + `verify.sql`/`verify_0009.sql` + **pgTAP**.
- **Auth:** Site URL + allowlisted Redirect URLs; **`Confirm email` ON**;
  password policy + leaked-password; **rate limits**; **MFA TOTP** + enroll
  admins + `REQUIRE_ADMIN_MFA=true`; session lifetime; `email verification`.
- **Storage:** `resumes`,`application-files` private; 5MB; `application/pdf`;
  policies. 
- `record_audit_event` admin-gate recommended (see risks).

**Vercel (external):** HTTPS; env vars (no secrets in `NEXT_PUBLIC_*`); no
`service_role`; `NEXT_PUBLIC_SITE_URL`; `allowedOrigins`; **WAF**; no source
maps; server-only secrets. **DNS:** valid HTTPS, `www`/apex, no `http`. 
**CSP/CORS** as above. 

**Dependencies:** `npm audit --omit=dev` **0 vulnerabilities** after `postcss
@8.5.23` override + **`zod@4.6.7`** (major; typecheck+tests+build verified;
**run full regression + `@hookform/resolvers` compat in CI**). **Dev-only
`vitest` advisories** (`tinypool`, `@vitest/mocker`, test tooling; not shipped;
upgrade `vitest@5` in CI when compatible; not auto-applied). **No auto major
upgrades.** **Recommend** `npm audit` in CI, Semgrep, CodeQL, secret scanning,
Dependabot, **do not auto `audit fix --force`.**

**Not implemented (needs infra/external):** shared rate-limit store; CAPTCHA;
CSRF token; full CSP without style `unsafe-inline`; service-role erasure; etc.

---

## 12. Remaining risks (honest)

**Medium / to address in production:**
1. **Mass assignment / no full column-level RLS** for `profiles.profile_status/
   email`, `consents`, `resumes.is_current`, `candidate_subscriptions`,
   `notifications`(mitigated 0009), `os_number`. **0009 added** for
   id/os_number/created_at/notifications/resumes/subscriptions/categories;
   **apply + verify**; further needs `SECURITY DEFINER` RPCs. (SEC-014.)
2. **`profile_status` self-settable** by non-admin via RLS; onboarding submit
   has app validation (consent+schema+resume) but DB doesn't enforce. Convert
   `submit_onboarding` to `SECURITY DEFINER`. 
3. **`record_audit_event` not admin-gated**; **admin audit best-effort / not
   atomic / not complete**; `admin_record_audit` `{error}` unchecked. (0009
   doesn't change; recommend.) 
4. **Rate limiting per-instance**; needs shared store + CAPTCHA + Supabase +
   WAF. No app-level admin-action limit. 
5. **No admin MFA enforced by default**; `REQUIRE_ADMIN_MFA` optional + untested
   against live Supabase MFA; admin server actions check `isAdmin` not `aal2`.
6. **CSP `script-src` nonce** requires **browser verification**; `style-src
   'unsafe-inline'`; `connect-src` Supabase; can't verify no hydration breakage
   headless. (Built + nonce observed.) 
7. **httpOnly session cookies vs live Realtime**; browser client can't read
   httpOnly token; Realtime may not deliver; periodic `router.refresh()` +
   `interval` fallback. **Realtime not verified in a browser.** Recommend
   server-side realtime token. 
8. **`@supabase/ssr` previously httpOnly=false**; now true; **`createBrowser
   Client`** can't read/write session; relies on server + periodic refresh.
9. **Payment scaffolding vs no payment:** `PAYMENT_ACTIVATION_ENABLED` no-op;
   `payment_status='paid'` manual; **no verified payment/webhook/replay/dedup;
   misleading `/pricing/confirm` copy.** (No money moved today.) 
10. **`LEGAL_GATE` not code-enforced**; payment-legal review pending. 
11. **`PAYMENT_ACTIVATION_ENABLED` doesn't gate plan selection**; no payment
    required before quota/`active`. (No payment today.) 
12. **No app account-deletion + no GDPR data export**; needs `service_role`
    erasure + storage cleanup + retention + legal. 
13. **No malware scan / structural PDF sandbox**; malformed PDF accepted; 
    `%%EOF` best-effort. 
14. **`resumes`/`application-files` not separately verified** on live DB;
    **`storage.foldername`→`split_part`** used; verify. 
15. **`consents` self-insert** (own; `policy_version` not re-checked; `submit
    Onboarding` checks `policy_version` app-level; `POLICY_VERSION` match
    recommended). 
16. **`os_number` user-modifiable currently**; 0009 protects non-admin;
    admin payment keys by `os_number` (F-16); recommend key by `id`. 
17. **`record_audit`/`console.error` verbosity**; no scrubber; no log retention.
18. **`X-Powered-By`** removed; `X-DNS` off; no `COEP`; `CORP/COOP` set.
19. **Supabase Auth server-side settings not in repo** (rate limits, MFA, email
    confirm, password policy, allowlists, `force` RLS) — **must verify**. 
20. **`stripe` unused dep + `src/lib/rbac.ts` dead code**; not security holes;
    cleanup recommended. 
21. **No app test against live staging Supabase; no pgTAP; no OWASP ZAP; no
    Semgrep/CodeQL run here.** **No claim 100% secure.**

**Low / accepted:** `style-src 'unsafe-inline'`; `getCurrentUser` silent
fail-closed; `form-action` WhatsApp; `X-Frame-Options` + CSP redundant; 
`Content-Disposition` sanitized name; `service_role` not used; `catch{}` for
optional anti-enumeration; `console.error` tag-only; `RealtimeRefresher`
periodic fallback; `POLICY_VERSION` manual.

---

## 13. What was implemented in this change

See `docs/SECURITY_AUDIT_REPORT_2026-12-04.md` for full diff. Summary:
- `src/lib/rate-limit.ts` (+ applied to auth). 
- `src/lib/pdf.ts` (+ PDF validation; `safeFileName`). 
- `src/actions/admin-application-file.ts`: **PDF `AND`→`OR` fix + magic bytes +
  randomized storage key**. 
- `src/app/api/application-file/route.ts`: **401 not redirect; `attachment`;
  `nosniff`; `CSP sandbox`; `CORP`; forced `application/pdf`; `safeFileName`**. 
- `src/actions/auth.ts`: **rate limiting; `.max` caps; safe;** (kept
  anti-enumeration). `src/lib/validations/auth.ts`. 
- `src/actions/settings.ts` + `PasswordSettingsForm` + i18n:
  **current-password re-auth + rate limit** for password change. 
- `src/lib/supabase/{server,middleware}.ts`: **httpOnly+secure+SameSite+path
  cookies**. `src/lib/supabase/middleware.ts`: **per-request CSP nonce**. 
- `src/lib/security.ts` + `next.config.ts`: **nonce+`strict-dynamic` CSP (no
  script `unsafe-inline`); `poweredByHeader:false`; `X-DNS-Prefetch-Control
  off`; extra Permissions-Policy; remove CSP from config; HSTS...**. 
- `src/lib/auth.ts`: **`isSessionMfaVerified`; `REQUIRE_ADMIN_MFA`; 
  `requireAdmin` aal2** (optional). 
- `supabase/migrations/0009_column_level_security.sql` (+ `supabase/verify
  _0009.sql`): **column locks; PDF checks; subscription/category restrictions**. 
- `tests/security.test.ts`. 
- **Deps:** `postcss` `8.5.23` override; **`zod@4.6.7`** (+ `errorMap`→`error`); 
  `npm audit --omit=dev` **0 vulnerabilities**; dev-only vitest noted. 
- This **`SECURITY.md`** + audit report. 

**Verification run:** `npm run typecheck`, `npm test` (**54 passed**), `npm run
build`, `npm start` + `curl` (security headers + CSP nonce observed), `npm
audit --omit=dev` (**0**). **Not** verified against live Supabase/Vercel
(migration 0009 + Supabase config + browser Realtime/CSP + payment + pgTAP).

---

## 14. Maintenance schedule

- **Continuous:** `npm audit` + Semgrep + CodeQL + secret scanning in CI; run
  tests; typecheck; lint; build. 
- **Weekly:** review admin/audit logs; dependency patches; secret scan. 
- **Monthly:** RLS/pgTAP re-test; header check; `verify.sql`; access review
  (`user_roles`); CSP. 
- **Quarterly:** penetration test; ASVS review; incident-response drill;
  backup/restore test; GDPR review; MFA review; **Supabase/Vercel config
  review**. 
- **On change:** re-run full suite + `verify.sql`; re-apply/verify migrations
  on staging; no destructive prod tests. 
- **Annually:** full audit; `INCIDENT_RESPONSE` update; legal. 

---

## 15. Relationship to existing docs
Additive. Existing `SECURITY_AUDIT.md`, `SECURITY_ARCHITECTURE.md`,
`SECURITY_POLICIES.md`, `INCIDENT_RESPONSE.md`, `ACCESS_CONTROL_MATRIX.md`,
`DATA_RETENTION_POLICY.md`, `PRIVACY`, `DATABASE_MIGRATIONS.md`,
`LEGAL_ACTIVATION_CHECKLIST.md`, `PRICING_PLANS.md`, `ADMIN_PLAN_MANAGEMENT.md`
remain. `SECURITY_AUDIT.md` has known stale items; current-code facts here
supersede where noted. Not a substitute for legal review or live verification.

**Report contact:** security reports → `reachlyiesupport@gmail.com`
(replace with dedicated security contact in production; see `INCIDENT_RESPONSE`).
