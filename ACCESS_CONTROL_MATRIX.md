# ACCESS_CONTROL_MATRIX.md — Reachly

> **Fase 2 (CVORA) — Threat modeling & access-control mapping.** Complementa `SECURITY_AUDIT.md`.
> Verificação sempre **server-side + database**; nada depende de UI escondida. **Deny-by-default.** RLS é a barreira final.

## 1. Papéis (Roles)

| Papel | Quem | Como é concedido | Verificação |
|---|---|---|---|
| **Anonymous** | não autenticado | — | `getCurrentUser()===null`; RLS `to authenticated`; middleware; público só `/`, `/login`, `/register`, `/forgot-password`, `/update-password`, `/contact`, `/privacy`, `/terms`, `/auth/callback`. |
| **Candidate** | utilizador autenticado não-admin; `profile_status` `draft`/`submitted` | Supabase Auth; profile auto-criado `draft` | `requireUser`; `profile_status==='submitted'` p/ `/dashboard`; `!isAdmin`; RLS `user_id=auth.uid()`. |
| **Administrator** | linha em `public.user_roles(role='admin')` | **só** `service_role`/SQL editor; **nunca** self-promotion; `user_roles` sem policy/grant p/ `authenticated` | `isAdmin`/`requireAdmin`; `public.is_admin()`; RLS `or is_admin()`. **Recomendado:** exigir **MFA/aal2** (SEC-006). |

Candidato não acede a dados de outro candidato mesmo manipulando UUID/URL/API (RLS `auth.uid()` + checks). Internal notes só admin. CV só own/admin + Storage policy.

## 2. Páginas/rotas × papel

| Rota | Anonymous | Candidate | Admin |
|---|---|---|---|
| `/`, `/contact`, `/privacy`, `/terms` | ✅ | ✅ | ✅ |
| `/login`, `/register`, `/forgot-password`, `/update-password` | ✅ | redirect `/dashboard` | redirect `/dashboard` (login→`/admin`) |
| `/auth/callback` | ✅ (consome code/token; `next` sanitizado; `type` allowlist) | ✅ | ✅ |
| `/onboarding` | ❌→`/login` | ✅ (não-admin) | ❌→`/admin` |
| `/dashboard/**` | ❌→`/login` | ✅ own + `submitted` + `!isAdmin` | redirect `/admin` |
| `/admin/**` | ❌→`/login` | ❌→`/dashboard` | ✅ `requireAdmin` (recomendado aal2) |
| `GET /api/resumes/[id]` | 401 | ✅ own RLS + signed URL; **não** outro candidato | ✅ `is_admin` |
| Server Actions `src/actions/*` | `unauthorized` | conforme abaixo | conforme abaixo |

## 3. Base de dados × papel (RLS)

`RLS on` em todas. `auth.uid()` prova ownership. `with check` em update. `is_admin()` para admin. **Sem policy DELETE** (excepto `user_roles` read-only; app não apaga). `audit_logs` (migration 0002): select admin; insert só `record_audit_event`; **append-only**.

| Tabela | Anonymous | Candidate (own) | Candidate (other) | Admin |
|---|---|---|---|---|
| `profiles` | ❌ | read; insert own; update own (⚠️ sem restrição por coluna SEC-014; app server valida; recomendado trigger) | ❌ | read; update |
| `professional_profiles` | ❌ | read; insert; update own | ❌ | read; update |
| `resumes` | ❌ | read; insert own; update own (⚠️ `storage_path` sem constraint SEC-014); sem delete | ❌ | read; update; sem delete |
| `applications` | ❌ | read own; **não** insert/update; retirada só `withdraw_application` RPC próprio `pending_review|approved` | ❌ | read; insert; update; sem delete |
| `application_history` | ❌ | read own; não escreve | ❌ | read; insert |
| `application_notes` | ❌ | **não** lê (admin-only) | ❌ | read; insert |
| `consents` | ❌ | read own; insert own (⚠️ sem restrição SEC-014; recomendado reforçar; retirada só `withdraw_consent`); sem update direto | ❌ | read |
| `notifications` | ❌ | read own; update own (⚠️ só valida `user_id`; app só `is_read`; recomendado restringir SEC-014); insert só admin | ❌ | read; insert; update |
| `user_roles` | ❌ | read own; **não escreve** | ❌ | read; **não escreve** (só service_role/SQL) |
| `audit_logs` (0002) | ❌ | insert via RPC; não update/delete; read só admin | ❌ | read; append-only |

**Storage `resumes`:** private; `authenticated`; select own-or-admin; insert own `(foldername[1]=auth.uid())`; update own; delete own-or-admin; `public=false`; `application/pdf`; ≤5MB. Download só signed URL server-side após check RLS; `Content-Disposition: attachment`; 10 min.

## 4. Server Actions × permissão

| Action | Anonymous | Candidate | Admin | Input |
|---|---|---|---|---|
| `loginAction` | ✅ | ✅ | ✅→`/admin` | Zod; `next` `safeRedirectPath`; genérico; `aal2` recomendado p/ admin |
| `registerAction` | ✅ | ✅ | — | Zod; **não aceita role**; min8 (recomendado reforçar); rate-limit recomendado; email verification; `emailRedirectTo` |
| `forgotPasswordAction` | ✅ genérico | ✅ | ✅ | Zod; sem enumeração; rate-limit recomendado |
| `updatePasswordAction` (recovery) | requer sessão de recovery | ✅ own | ✅ | Zod min8; `getUser`; **revoga outras sessões** |
| `changePasswordAction` (settings) | ❌ | ✅ own | ✅ own | Zod min8; `getUser`; **revoga outras sessões**; **reauth senha atual recomendado SEC-007** |
| `logoutAction` | ✅ | ✅ `signOut` | ✅ | |
| `saveOnboardingDraft` | ❌ | ✅ !isAdmin; own; Zod; step1-3; `profile_status` não sobrescrito; campos picked | ❌ | `step` inteiro 1-3 |
| `submitOnboarding` | ❌ | ✅ !isAdmin; own; Zod; **resume atual**; **consentimento**; `profile_status=submitted` server; `consent`; `policy_version` | ❌ | `consent=true`; recomendado reforçar no DB SEC-014 |
| `uploadResumeAction` | ❌ | ✅ !isAdmin; own; `File`; ≤5MB; `.pdf`+`application/pdf`+`%PDF-`; random name; per-user; `upsert:false`; cleanup; **malware scan recomendado SEC-012** | ❌ | `formData.file`; `next`... |
| `updateContactAction` | ❌ | ✅ own | ✅ own | Zod; só own; sem mass assignment; reauth recomendado SEC-007 |
| `withdrawConsentAction` | ❌ | ✅ own | ✅ own | `withdraw_consent` RPC próprio; reauth recomendado |
| `grantConsentAction` | ❌ | ✅ own | ✅ own | insert own; `23505`; `policy_version`; `consent_type`; recomendado reforçar SEC-014 |
| `withdrawApplicationAction` | ❌ | ✅ own | — | `withdraw_application` RPC; `pending_review|approved`; `for update`; não candidato-admin |
| `markNotificationReadAction` / `markAll...` | ❌ | ✅ own `user_id` | ✅ own | só `is_read` app; recomendado restringir DB SEC-014 |
| `setLocaleAction` | ✅ | ✅ | ✅ | `isLocale`; `secure`; `sameSite=lax`; sync profile own |
| `createApplicationAction` (admin) | ❌ | ❌ | ✅ | Zod; candidate `submitted`; **active consent**; resume own candidate; `pending_review`; `approved_*` null; notifications; note; **audit recomendado**; `submitted` só admin com `submitted_at` + constraint; **evidência real** |
| `updateApplicationStatusAction` (admin) | ❌ | ❌ | ✅ | Zod status; `canTransition`; `submitted_at`; `.eq('status',current)` concorrência; `approved_by`; history; notify; **nunca `submitted` sem submissão real**; **audit recomendado** |
| `addApplicationNoteAction` (admin) | ❌ | ❌ | ✅ | note len; admin-only insert; **audit recomendado** |

## 5. Campos protegidos (não modificáveis por candidato)

`user_roles.*`, `profiles.id`, `applications.*` (status/company/submitted/approved/notes...), `application_history.*`, `application_notes.*`, `audit_logs.*`, `consents.withdrawn_at` só `withdraw_consent`, `resumes` via server. **App** protege; **DB** deve reforçar (SEC-014, migration aditiva futura + triggers + `SECURITY DEFINER` + pgTAP). `handle_new_user` não copia role. `is_admin` não gameable. `user_id` ownership `with check`.

## 6. API (CORS/CSRF/rate limit/erros)

Same-origin; sem CORS permissivo. Next 15 server actions origin-check + `SameSite=lax`. **Rate limiting recomendado SEC-005.** Size limits (6mb + 5MB + Zod caps). Erros genéricos; sem secrets/stack. `/api/resumes/[id]` 401/404. `safeRedirectPath`. CSP+headers (Fase 5). 

## 7. Verificação de authz (checklist por operação)

1. identidade `getCurrentUser`/`getUser`; 2. papel `isAdmin`/`requireAdmin`; 3. ownership `auth.uid()`/`user_id`/RLS; 4. permissão ação; 5. validação Zod; 6. rate limit; 7. audit; 8. `with check`. 

*Ver `SECURITY_AUDIT.md` para achados; `SECURITY_ARCHITECTURE.md`, `SECURITY_TEST_REPORT.md`.*
