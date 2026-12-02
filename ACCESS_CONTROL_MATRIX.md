# ACCESS_CONTROL_MATRIX.md â€” Reachly

> **Fase 2 (REACHLY) â€” Threat modeling & access-control mapping.** Complementa `SECURITY_AUDIT.md`.
> VerificaÃ§Ã£o sempre **server-side + database**; nada depende de UI escondida. **Deny-by-default.** RLS Ã© a barreira final.

## 1. PapÃ©is (Roles)

| Papel | Quem | Como Ã© concedido | VerificaÃ§Ã£o |
|---|---|---|---|
| **Anonymous** | nÃ£o autenticado | â€” | `getCurrentUser()===null`; RLS `to authenticated`; middleware; pÃºblico sÃ³ `/`, `/login`, `/register`, `/forgot-password`, `/update-password`, `/contact`, `/privacy`, `/terms`, `/auth/callback`. |
| **Candidate** | utilizador autenticado nÃ£o-admin; `profile_status` `draft`/`submitted` | Supabase Auth; profile auto-criado `draft` | `requireUser`; `profile_status==='submitted'` p/ `/dashboard`; `!isAdmin`; RLS `user_id=auth.uid()`. |
| **Administrator** | linha em `public.user_roles(role='admin')` | **sÃ³** `service_role`/SQL editor; **nunca** self-promotion; `user_roles` sem policy/grant p/ `authenticated` | `isAdmin`/`requireAdmin`; `public.is_admin()`; RLS `or is_admin()`. **Recomendado:** exigir **MFA/aal2** (SEC-006). |

Candidato nÃ£o acede a dados de outro candidato mesmo manipulando UUID/URL/API (RLS `auth.uid()` + checks). Internal notes sÃ³ admin. CV sÃ³ own/admin + Storage policy.

## 2. PÃ¡ginas/rotas Ã— papel

| Rota | Anonymous | Candidate | Admin |
|---|---|---|---|
| `/`, `/contact`, `/privacy`, `/terms` | âœ… | âœ… | âœ… |
| `/login`, `/register`, `/forgot-password`, `/update-password` | âœ… | redirect `/dashboard` | redirect `/dashboard` (loginâ†’`/admin`) |
| `/auth/callback` | âœ… (consome code/token; `next` sanitizado; `type` allowlist) | âœ… | âœ… |
| `/onboarding` | âŒâ†’`/login` | âœ… (nÃ£o-admin) | âŒâ†’`/admin` |
| `/dashboard/**` | âŒâ†’`/login` | âœ… own + `submitted` + `!isAdmin` | redirect `/admin` |
| `/admin/**` | âŒâ†’`/login` | âŒâ†’`/dashboard` | âœ… `requireAdmin` (recomendado aal2) |
| `GET /api/resumes/[id]` | 401 | âœ… own RLS + signed URL; **nÃ£o** outro candidato | âœ… `is_admin` |
| Server Actions `src/actions/*` | `unauthorized` | conforme abaixo | conforme abaixo |

## 3. Base de dados Ã— papel (RLS)

`RLS on` em todas. `auth.uid()` prova ownership. `with check` em update. `is_admin()` para admin. **Sem policy DELETE** (excepto `user_roles` read-only; app nÃ£o apaga). `audit_logs` (migration 0002): select admin; insert sÃ³ `record_audit_event`; **append-only**.

| Tabela | Anonymous | Candidate (own) | Candidate (other) | Admin |
|---|---|---|---|---|
| `profiles` | âŒ | read; insert own; update own (âš ï¸ sem restriÃ§Ã£o por coluna SEC-014; app server valida; recomendado trigger) | âŒ | read; update |
| `professional_profiles` | âŒ | read; insert; update own | âŒ | read; update |
| `resumes` | âŒ | read; insert own; update own (âš ï¸ `storage_path` sem constraint SEC-014); sem delete | âŒ | read; update; sem delete |
| `applications` | âŒ | read own; **nÃ£o** insert/update; retirada sÃ³ `withdraw_application` RPC prÃ³prio `pending_review|approved` | âŒ | read; insert; update; sem delete |
| `application_history` | âŒ | read own; nÃ£o escreve | âŒ | read; insert |
| `application_notes` | âŒ | **nÃ£o** lÃª (admin-only) | âŒ | read; insert |
| `consents` | âŒ | read own; insert own (âš ï¸ sem restriÃ§Ã£o SEC-014; recomendado reforÃ§ar; retirada sÃ³ `withdraw_consent`); sem update direto | âŒ | read |
| `notifications` | âŒ | read own; update own (âš ï¸ sÃ³ valida `user_id`; app sÃ³ `is_read`; recomendado restringir SEC-014); insert sÃ³ admin | âŒ | read; insert; update |
| `user_roles` | âŒ | read own; **nÃ£o escreve** | âŒ | read; **nÃ£o escreve** (sÃ³ service_role/SQL) |
| `audit_logs` (0002) | âŒ | insert via RPC; nÃ£o update/delete; read sÃ³ admin | âŒ | read; append-only |

**Storage `resumes`:** private; `authenticated`; select own-or-admin; insert own `(foldername[1]=auth.uid())`; update own; delete own-or-admin; `public=false`; `application/pdf`; â‰¤5MB. Download sÃ³ signed URL server-side apÃ³s check RLS; `Content-Disposition: attachment`; 10 min.

## 4. Server Actions Ã— permissÃ£o

| Action | Anonymous | Candidate | Admin | Input |
|---|---|---|---|---|
| `loginAction` | âœ… | âœ… | âœ…â†’`/admin` | Zod; `next` `safeRedirectPath`; genÃ©rico; `aal2` recomendado p/ admin |
| `registerAction` | âœ… | âœ… | â€” | Zod; **nÃ£o aceita role**; min8 (recomendado reforÃ§ar); rate-limit recomendado; email verification; `emailRedirectTo` |
| `forgotPasswordAction` | âœ… genÃ©rico | âœ… | âœ… | Zod; sem enumeraÃ§Ã£o; rate-limit recomendado |
| `updatePasswordAction` (recovery) | requer sessÃ£o de recovery | âœ… own | âœ… | Zod min8; `getUser`; **revoga outras sessÃµes** |
| `changePasswordAction` (settings) | âŒ | âœ… own | âœ… own | Zod min8; `getUser`; **revoga outras sessÃµes**; **reauth senha atual recomendado SEC-007** |
| `logoutAction` | âœ… | âœ… `signOut` | âœ… | |
| `saveOnboardingDraft` | âŒ | âœ… !isAdmin; own; Zod; step1-3; `profile_status` nÃ£o sobrescrito; campos picked | âŒ | `step` inteiro 1-3 |
| `submitOnboarding` | âŒ | âœ… !isAdmin; own; Zod; **resume atual**; **consentimento**; `profile_status=submitted` server; `consent`; `policy_version` | âŒ | `consent=true`; recomendado reforÃ§ar no DB SEC-014 |
| `uploadResumeAction` | âŒ | âœ… !isAdmin; own; `File`; â‰¤5MB; `.pdf`+`application/pdf`+`%PDF-`; random name; per-user; `upsert:false`; cleanup; **malware scan recomendado SEC-012** | âŒ | `formData.file`; `next`... |
| `updateContactAction` | âŒ | âœ… own | âœ… own | Zod; sÃ³ own; sem mass assignment; reauth recomendado SEC-007 |
| `withdrawConsentAction` | âŒ | âœ… own | âœ… own | `withdraw_consent` RPC prÃ³prio; reauth recomendado |
| `grantConsentAction` | âŒ | âœ… own | âœ… own | insert own; `23505`; `policy_version`; `consent_type`; recomendado reforÃ§ar SEC-014 |
| `withdrawApplicationAction` | âŒ | âœ… own | â€” | `withdraw_application` RPC; `pending_review|approved`; `for update`; nÃ£o candidato-admin |
| `markNotificationReadAction` / `markAll...` | âŒ | âœ… own `user_id` | âœ… own | sÃ³ `is_read` app; recomendado restringir DB SEC-014 |
| `setLocaleAction` | âœ… | âœ… | âœ… | `isLocale`; `secure`; `sameSite=lax`; sync profile own |
| `createApplicationAction` (admin) | âŒ | âŒ | âœ… | Zod; candidate `submitted`; **active consent**; resume own candidate; `pending_review`; `approved_*` null; notifications; note; **audit recomendado**; `submitted` sÃ³ admin com `submitted_at` + constraint; **evidÃªncia real** |
| `updateApplicationStatusAction` (admin) | âŒ | âŒ | âœ… | Zod status; `canTransition`; `submitted_at`; `.eq('status',current)` concorrÃªncia; `approved_by`; history; notify; **nunca `submitted` sem submissÃ£o real**; **audit recomendado** |
| `addApplicationNoteAction` (admin) | âŒ | âŒ | âœ… | note len; admin-only insert; **audit recomendado** |

## 5. Campos protegidos (nÃ£o modificÃ¡veis por candidato)

`user_roles.*`, `profiles.id`, `applications.*` (status/company/submitted/approved/notes...), `application_history.*`, `application_notes.*`, `audit_logs.*`, `consents.withdrawn_at` sÃ³ `withdraw_consent`, `resumes` via server. **App** protege; **DB** deve reforÃ§ar (SEC-014, migration aditiva futura + triggers + `SECURITY DEFINER` + pgTAP). `handle_new_user` nÃ£o copia role. `is_admin` nÃ£o gameable. `user_id` ownership `with check`.

## 6. API (CORS/CSRF/rate limit/erros)

Same-origin; sem CORS permissivo. Next 15 server actions origin-check + `SameSite=lax`. **Rate limiting recomendado SEC-005.** Size limits (6mb + 5MB + Zod caps). Erros genÃ©ricos; sem secrets/stack. `/api/resumes/[id]` 401/404. `safeRedirectPath`. CSP+headers (Fase 5). 

## 7. VerificaÃ§Ã£o de authz (checklist por operaÃ§Ã£o)

1. identidade `getCurrentUser`/`getUser`; 2. papel `isAdmin`/`requireAdmin`; 3. ownership `auth.uid()`/`user_id`/RLS; 4. permissÃ£o aÃ§Ã£o; 5. validaÃ§Ã£o Zod; 6. rate limit; 7. audit; 8. `with check`. 

*Ver `SECURITY_AUDIT.md` para achados; `SECURITY_ARCHITECTURE.md`, `SECURITY_TEST_REPORT.md`.*

