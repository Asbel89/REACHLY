# REACHLY — Enterprise Security Audit & Hardening Report

**Date:** 2026-12-04
**Role:** Senior Cybersecurity Engineer / AppSec Architect / DevSecOps / Pentest
**Scope:** Full codebase, auth, RLS, storage, payments, API, frontend, deps,
config, Supabase, Vercel (reviewed; external not applied).
**Standards:** OWASP ASVS, OWASP Top 10, OWASP API Security Top 10, GDPR.
**Verdict:** **No Critical or confirmed High-severity vulnerabilities found in
current code.** Existing baseline is strong. Several **Medium** hardening gaps
were **implemented**; some **Medium/Low** items remain as documented risks /
external configuration. **No claim of 100% immunity.**

See `SECURITY.md` for architecture/protections/remaining risks/config/incident/
maintenance. This report is the prioritized findings + changes list.

---

## 0. Executive summary

REACHLY (Next.js 15 + Supabase + Vercel) already had a solid baseline:
Supabase `getUser()` server validation, no `service_role`, RLS on all 16
tables, `SECURITY DEFINER` + `search_path`, server-side authz + `isAdmin`,
zod, private PDF buckets + signed URLs + magic bytes + 5MB, no raw SQL, no
`dangerouslySetInnerHTML`, safe redirects, security headers + CSP, `safeRedirect
Path`, `PAYMENT_ACTIVATION_ENABLED` no-op, no payment implemented, no committed
secrets, `server-only`, `.env*` ignored.

**Key issue class found & partially addressed:** **mass assignment / no
column-level RLS** (SEC-014); **`admin_record_audit` best-effort**; **no app
rate limit**; **session cookie `httpOnly=false`** (from `@supabase/ssr`
default); **CSP `script-src 'unsafe-inline'`**; **admin PDF `AND`→OR**; **no
current-password re-auth**; **no MFA**; **dependency advisories**. 

**Implemented in this change:** see §3. **Remaining:** see `SECURITY.md` §12 +
§4 below.

**Could NOT verify against live systems** (no staging Supabase creds for
destructive tests; no browser; no pgTAP run; migration 0009 not applied to a
live DB). We did NOT perform destructive tests on production. We did NOT print
secrets. 

---

## 1. Method

- Read entire `src/`, `supabase/migrations/*`, `supabase/verify.sql`,
  `next.config.ts`, `package.json`, `.gitignore`, `.env.example`, `.env.local`
  (keys only; **no secrets printed**), existing `SECURITY_*.md`, `docs/`, tests.
- 6 parallel read-only audits (auth/session; admin; RLS/migrations; file
  upload; payments; secrets/config). Findings cross-checked against code.
- **Not modified before inspection.** No blind rewrites. Functionality preserved.
- **Verification run:** `npm run typecheck`, `npm test` (**54 passed**; was 43),
  `npm run build`, `npm start` + `curl` (headers + CSP nonce + no `X-Powered-
  By`), `npm audit` (before/after), `npm audit --omit=dev` (**0**). 
- **Not run:** OWASP ZAP, Semgrep, CodeQL, pgTAP, live Supabase authz tests,
  browser Realtime/CSP, malware scan. Recommended (§5).

---

## 2. Findings (prioritized)

Severity scale: Critical > High > Medium > Low > Informational. 
**Confirmed exploitable cross-tenant/admin-escalation/payment-forgery: NONE
found.** RLS + server authz + no `service_role` + `user_roles` not writable
prevent it. 

### 2.1 No Critical

### 2.2 No confirmed High
(Existing `npm audit` **dev-only** `tinypool` "critical" is test tooling, not
shipped; see §4. **Production `npm audit --omit=dev` = 0** after fixes.)

### 2.3 Medium — **Implemented** ✅

| ID | Finding | Severity | Affected files | Remediation (done) |
|---|---|---|---|---|
| M1 / SEC-014 | Mass assignment; no column-level RLS on `profiles`/`notifications`/`resumes`/`consents`/`candidate_*` | Medium | `supabase/migrations/0001`, `0002` note; app | New **`0009_column_level_security.sql`** + `verify_0009.sql`: `profiles` protect `id/os_number/created_at`; `notifications` non-admin only `is_read`; `resumes` PDF CHECKs + own-folder; `candidate_subscriptions` insert restriction; `candidate_job_categories` max trigger. **Apply+verify on staging.** |
| M2 | Admin PDF check inverted (`AND` vs `OR`) + no magic bytes | Medium | `src/actions/admin-application-file.ts` | **`OR`→ require ext+MIME+`%PDF-`; `validatePdfFile`; reject malformed; randomized key** |
| M3 | No application-level rate limiting | Medium | `src/actions/auth.ts`, `src/middleware.ts` | **`src/lib/rate-limit.ts`** on login/register/forgot/update/change-password. Shared store + CAPTCHA + Supabase + WAF recommended (remaining). |
| M4 | Session cookie `httpOnly=false` | Medium→secure | `@supabase/ssr` default; `src/lib/supabase/*` | **`httpOnly:true,secure,sameSite:lax,path:/`** server+middleware. Realtime fallback noted. |
| M5 | CSP `script-src 'unsafe-inline'` | Medium | `next.config.ts` | **per-request nonce + `strict-dynamic`; no script `unsafe-inline`; `unsafe-eval` dev-only; CSP→middleware**. `style-src` unsafe-inline retained. |
| M6 | No current-password re-authentication | Medium | `src/actions/settings.ts`, form | **`currentPassword` + `signInWithPassword` re-auth + rate limit; `signOut others`; i18n**. |
| M7 | `/api/application-file` `inline` + not 401 | Medium/Low | `src/app/api/application-file/route.ts` | **`attachment`; `nosniff`; `CSP sandbox`; `CORP`; forced `application/pdf`; `getCurrentUser`→401; `safeFileName`**. |
| M8 | No admin MFA | Medium→optional | `src/lib/auth.ts`, `.env` | **`isSessionMfaVerified` + `REQUIRE_ADMIN_MFA`→aal2 `requireAdmin`** (default OFF; Supabase MFA + enrol; admin actions note). |
| M9 | Dependency advisories | Medium | `package.json` | **`postcss@8.5.23` override; `zod@4.6.7`; `errorMap`→`error`**. `npm audit --omit=dev`=0. Dev vitest noted. No auto major. |

### 2.4 Medium — **Documented remaining risks** ⚠️ (not fully resolved; need
staging verification / external config / larger refactor)

- **R1** `profile_status`, `profiles.email`, `consents`, `resumes.is_current`,
  `os_number`, `candidate_subscriptions` still row-level; full lockdown needs
  `SECURITY DEFINER` RPCs + pgTAP. **0009 partial.**
- **R2** `record_audit_event` not admin-gated; admin audit **not atomic**, not
  complete, `rpc` `{error}` unchecked, `.catch` best-effort. (`admin_record_
  audit` admin-gated.) 
- **R3** Rate limit per-instance; no shared store/CAPTCHA/WAF; no admin-action
  limit; Supabase Auth limits external. 
- **R4** MFA optional + untested live; admin actions not `aal2`. 
- **R5** `submitOnboarding` `profile_status='submitted'` DB not enforced. 
- **R6** Payment scaffolding vs no payment; no verified confirmation/webhook/
  replay/dedup; `payment_status='paid'` manual; `LEGAL_GATE` unenforced; no
  payment gate before quota/active; misleading `/pricing/confirm` copy. (No
  money today.) 
- **R7** No app account-deletion + no GDPR export; needs `service_role` erasure.
- **R8** No malware scan / structural PDF sandbox. 
- **R9** `consents` self-insert; `policy_version` not DB-enforced. 
- **R10** `os_number` user-modifiable pre-0009; admin keyed by `os_number`. 

### 2.5 Low / Informational

- `style-src 'unsafe-inline'`; `X-Powered-By` removed; `X-DNS` off; no `COEP`;
  `CORP/COOP`; `nosniff`. `console.error` tag-only. `catch{}` anti-enumeration.
  `getCurrentUser` silent fail-closed. `safeRedirectPath`. `reachly_locale`.
  `record_audit` note. `rbac.ts` dead. `stripe` unused. `registerAction`
  `console.error` raw-throw (`.message`). `X-Frame-Options`+`frame-ancestors`
  redundant. `form-action` wa.me. `Content-Disposition` sanitized. `CSP
  connect-src` Supabase. `VERCEL_OIDC_TOKEN` in gitignored `.env.local`. `.env
  .example` has real publishable key (public). `POLICY_VERSION`. `getSiteUrl`.
  `requireUser` vs 401. `application-file` `requireUser`→401 now. 
- **Account enumeration:** login `emailNotConfirmed` vs `invalidCredentials`;
  register `checkEmail`; reset always generic. Recommend uniform + Supabase
  confirm-email + rate limit. 

---

## 3. Changes implemented (documented; nothing hidden)

### Code
1. `src/lib/rate-limit.ts` (new): in-memory limiter + `clientIpFromHeaders`.
2. `src/lib/pdf.ts` (new): `validatePdfFile`, `hasPdfMagic`, `hasPdfEof`,
   `isPdfMime`, `hasPdfExtension`, `safeFileName`, `MAX_PDF_BYTES`.
3. `src/lib/security.ts` (new): `buildCsp` (nonce+strict-dynamic), `generate
   Nonce`.
4. `src/actions/admin-application-file.ts`: PDF `OR`+magic; `validatePdfFile`;
   `crypto.randomUUID()` storage key; `MAX_BYTES`.
5. `src/app/api/application-file/route.ts` (rewrite): 401; `attachment`;
   `nosniff`; `CSP sandbox`; `CORP`; `application/pdf`; `private,no-store`;
   `safeFileName`; admin re-check.
6. `src/actions/auth.ts`: rate limiting login/register/forgot/update-password;
   `resetRateLimit` on success; safe.
7. `src/lib/validations/auth.ts`: `.max(254)` email/`.max(72)` password login.
8. `src/actions/settings.ts`: `changePasswordAction` **`currentPassword` re-auth
   + rate limit**; `rate-limit`. `src/components/dashboard/settings-forms.tsx`
   current-password field. `src/lib/i18n/messages.ts` keys (pt+en).
9. `src/lib/supabase/server.ts`: `cookieOptions` httpOnly+secure+sameSite+path;
   `setAll`. No `service_role`.
10. `src/lib/supabase/middleware.ts` (rewrite): per-request **CSP nonce**;
    httpOnly+secure+SameSite+path; `x-nonce`; CSP response; redirects keep
    cookies+CSP; auth; no service_role.
11. `next.config.ts` (rewrite): **`poweredByHeader:false`**; `X-DNS-Prefetch
    -Control off`; extended `Permissions-Policy`; `Origin-Agent-Cluster`;
    **remove CSP from config** (middleware); keep HSTS/nosniff/XFO/Referrer/
    COOP/CORP; `X-Frame-Options DENY`. `serverActions.bodySizeLimit`. 
12. `src/lib/auth.ts`: `isSessionMfaVerified`; `requireAdminMfa`; `requireAdmin`
    optional `aal2`. (No `isAdmin` change; no self-promotion.)
13. `src/lib/validations/onboarding.ts`: `errorMap`→`error` (zod4).
14. `supabase/migrations/0009_column_level_security.sql` (new). 
15. `supabase/verify_0009.sql` (new). 
16. `tests/security.test.ts` (new): rate-limit, PDF, safeFileName, CSP. 
17. `SECURITY.md` (new). This report. 

### Dependencies (`package.json`, lockfile)
- `postcss` → `8.5.23` + `"overrides":{"postcss":"8.5.23"}`. 
- `zod` → `4.6.7` (major; typecheck+tests+build verified; `@hookform/
  resolvers` compat CI; one `errorMap`→`error`). 
- **Production `npm audit --omit=dev` = 0.** Dev-only vitest `tinypool`/
  `@vitest/mocker` remain (not shipped; upgrade `vitest@5` when compatible; 
  not auto-forced). **No `audit fix --force`. No other major auto-upgrades.**

### Supabase migration (not applied to live DB)
- `0009_column_level_security.sql` additive; `NOT VALID` CHECKs + validate
  step; `verify_0009.sql`. **Apply on staging + verify + pgTAP + confirm app
  flows before production.**

---

## 4. Dependency & infrastructure results

`npm audit` (before): 6 (2 moderate, 2 high, 2 critical). 
After `postcss@8.5.23` + `zod@4.6.7`: **`npm audit --omit=dev` = 0**; total
3 (dev-only vitest). 
- **PostCSS** XSS + source-map reads → patched `8.5.23`. 
- **Zod** memory-exhaustion → `4.6.7` + input `.max`. 
- **vitest/tinypool/@vitest/mocker** dev-only → document; `vitest@5` later. 
- No Critical/High in production. **No auto major upgrade.** `npm outdated`
  recommended. `npm audit` in CI. 

**No committed secrets** (scan; `service_role` none; `*.pem`/`.env*` ignored;
`.env.example` placeholders + public publishable; `VERCEL_OIDC_TOKEN` gitignored
`.env.local`; recommend remove + not sync; no `console.log` secret; no `NEXT_
PUBLIC_*` secret). `STRIPE_SECRET_KEY` server-only unused. 

**Supabase external config required** (see `SECURITY.md` §11 + §12 R19): apply
migrations, `force` RLS, `user_roles` service-only, storage, **Confirm email**,
**rate limits**, **MFA**, password policy, allowlists, `service_role` secrecy. 
**Vercel external:** HTTPS, env, no `NEXT_PUBLIC_*` secrets, `NEXT_PUBLIC_SITE
_URL`, `allowedOrigins`, WAF, no sourcemaps, server-only secrets. 

---

## 5. Recommended further work (not done; cannot safely/verify here)

1. Apply + verify **0009** on staging; **pgTAP RLS** cross-user + column tests;
   `verify.sql`. 
2. **Shared rate-limit store + CAPTCHA + Supabase rate limits + WAF.**
3. **Admin MFA `aal2`** enforce + `adminCtx`/`adminContext` + Supabase TOTP. 
4. **Admin audit atomic + check `rpc` error + `record_audit_event` admin-gate +
   complete events.** 
5. **Full column lockdown via `SECURITY DEFINER` RPCs** (`submit_onboarding`,
   `set_profile_status`, `set_consent`, ...). 
6. **Payment:** if enabling, verified Stripe + **signed webhook** + **event-id
   idempotency** + reconciliation + no `paid` w/o verified + correct copy +
   `LEGAL_GATE`; else keep disabled + remove Stripe scaffolding. 
7. **GDPR:** account deletion + data export + retention + `service_role`
   erasure + storage cleanup + legal. 
8. **PDF:** malware scan + structural sandbox + sandboxed viewer. 
9. **OWASP ZAP / Semgrep / CodeQL / secret scanning / `npm audit` CI; ESLint
   `ignoreDuringBuilds:false`.** 
10. **CSP browser verify + Realtime server token; `serverActions.allowed
    Origins`.** 
11. **Session listing/revocation (`/admin/sessions`); suspicious-login +
    alerting + SIEM; log scrubbing; backups restore-test.**
12. Remove `VERCEL_OIDC_TOKEN`; don't sync `.env*`/`.vercel`; placeholder
    `.env.example` key. 
13. Cleanup `stripe` + `rbac.ts`. 

---

## 6. Verification checklist (final) — what was actually run

1. ✅ Full inspection before modifying. 
2. ✅ `npm run typecheck`. 
3. ✅ `npm test` **54 passed** (added `tests/security.test.ts`). 
4. ✅ `npm run build`. 
5. ✅ `npm start` + `curl`: security headers + CSP nonce + `strict-dynamic` +
   no `X-Powered-By`. 
6. ✅ `npm audit --omit=dev` **0**. 
7. ✅ RLS review (static; live verify pending). 
8. ✅ No secrets printed/committed; no service_role. 
9. ✅ No production data touched; no destructive tests. 
10. ✅ App still builds; existing tests green; functionality preserved. 
11. ⚠️ Not run: ZAP/Semgrep/CodeQL/pgTAP/live Supabase/browser; **0009** not
   applied; external Supabase/Vercel config not changed. **No 100% claim.**

**No vulnerability is claimed fixed without verification;** code-level fixes
verified by typecheck+tests+build; DB + external + browser items marked pending.
