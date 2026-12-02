# SECURITY_AUDIT.md â€” Reachly

> **Fase 1 do REACHLY â€” Discovery & Security Audit.**
> Documento gerado antes de qualquer alteraÃ§Ã£o de cÃ³digo. **NÃ£o contÃ©m segredos reais**; todos os valores sensÃ­veis sÃ£o placeholders (`<...>`).
> Produto auditado: **Reachly** (o app sobre o qual o template REACHLY foi aplicado). Plataforma de candidatos a emprego na Irlanda, bilÃ­ngue PT-BR/EN.

---

## 0. Escopo, metodologia e referenciais

- **Escopo:** cÃ³digo-fonte completo em `REACHLY/`, configuraÃ§Ã£o Next.js, migrations Supabase (`supabase/migrations/0001_init.sql`), polÃ­ticas RLS, Storage, autenticaÃ§Ã£o/sessÃ£o, Server Actions, a Ãºnica rota de API, variÃ¡veis de ambiente, dependÃªncias e integraÃ§Ãµes externas. **Sem** testes destrutivos em produÃ§Ã£o; **sem** alteraÃ§Ã£o de dados reais; **sem** expor segredos.
- **Metodologia:** inspeÃ§Ã£o estÃ¡tica ("atacante" + "engenheiro" + "auditor independente"), revisÃ£o de RLS/grants, revisÃ£o de `SECURITY DEFINER`, verificaÃ§Ã£o de runtime pontual (ex.: comportamento de `new URL` no Node, defaults do `@supabase/ssr` instalado), revisÃ£o da suÃ­te de testes (`vitest`). A validaÃ§Ã£o ponta-a-ponto autenticada contra o Supabase real continua **pendente** (ver Â§6.4 / Â§9).
- **Referenciais:** **OWASP ASVS 5.0** (primÃ¡rio), **OWASP Top 10**, **OWASP API Security Top 10**. Mapeamento por achado na coluna "ReferÃªncia".
- **NÃ£o-objetivos / limites honestos:** este documento **nÃ£o** declara o sistema "seguro", "compliant" ou "certificado". O build passar nÃ£o implica seguranÃ§a. Rate limiting, MFA, auditoria persistente, remoÃ§Ã£o de dados (GDPR) e *malware scanning* sÃ£o identificados como lacunas; nada foi verificado contra o ambiente Supabase de produÃ§Ã£o a partir deste terminal (sem `service_role`/SQL direto; consultas foram feitas pelo usuÃ¡rio no SQL Editor).
- **Nome no template:** o template chama o produto de "REACHLY"; aqui o produto Ã© **Reachly**. Conceitos do template (recruiters, administrative_logs, Claude/n8n, etc.) sÃ£o tratados com honestidade no Â§4.6 / Â§8.

---

## 1. InventÃ¡rio da Fase 1 (Discovery)

### 1.1 Estrutura do projeto

```
REACHLY/
â”œâ”€â”€ next.config.ts                 # Next 15.5.29, serverActions.bodySizeLimit=6mb, eslint.ignoreDuringBuilds=true
â”œâ”€â”€ src/
â”‚   â”œâ”€â”€ middleware.ts              # matcher amplo; delega a lib/supabase/middleware.updateSession
â”‚   â”œâ”€â”€ actions/                   # Server Actions ("use server")
â”‚   â”‚   â”œâ”€â”€ auth.ts                # register/login/forgot/updatePassword/logout
â”‚   â”‚   â”œâ”€â”€ onboarding.ts          # draft/submit + uploadResume
â”‚   â”‚   â”œâ”€â”€ settings.ts            # contact, password, consent
â”‚   â”‚   â”œâ”€â”€ admin.ts               # createApplication, updateStatus, addNote
â”‚   â”‚   â”œâ”€â”€ applications.ts        # withdraw
â”‚   â”‚   â”œâ”€â”€ notifications.ts       # mark read
â”‚   â”‚   â””â”€â”€ locale.ts              # set locale cookie + sync profile
â”‚   â”œâ”€â”€ app/
â”‚   â”‚   â”œâ”€â”€ api/resumes/[id]/route.ts   # Ãºnica rota de API
â”‚   â”‚   â”œâ”€â”€ auth/callback/route.ts      # OAuth/OTP callback
â”‚   â”‚   â””â”€â”€ ...                         # pÃ¡ginas (Â§1.2)
â”‚   â”œâ”€â”€ lib/
â”‚   â”‚   â”œâ”€â”€ auth.ts                # getCurrentUser/requireUser/isAdmin/requireAdmin/getActiveConsent
â”‚   â”‚   â”œâ”€â”€ supabase/{config,server,client,middleware}.ts
â”‚   â”‚   â”œâ”€â”€ validations/{auth,onboarding,settings,admin}.ts   # Zod
â”‚   â”‚   â”œâ”€â”€ utils.ts               # safeRedirectPath, cn, ...
â”‚   â”‚   â”œâ”€â”€ constants.ts           # RESUME_BUCKET, MAX_RESUME_BYTES, POLICY_VERSION, statuses, transitions
â”‚   â”‚   â””â”€â”€ i18n/...
â”‚   â””â”€â”€ components/...             # React; sem dangerouslySetInnerHTML/eval/localStorage de tokens
â”œâ”€â”€ supabase/
â”‚   â”œâ”€â”€ migrations/0001_init.sql   # schema + RLS + grants + RPC + bucket + trigger + realtime
â”‚   â””â”€â”€ verify.sql                 # relatÃ³rio de verificaÃ§Ã£o jÃ¡ executado pelo usuÃ¡rio
â”œâ”€â”€ tests/                         # vitest (i18n, validaÃ§Ãµes, etc.)
â””â”€â”€ docs/supabase-setup.md
```

### 1.2 PÃ¡ginas e rotas (frontend)

Rotas **pÃºblicas**: `/`, `/login`, `/register`, `/forgot-password`, `/update-password`, `/contact`, `/privacy`, `/terms`, `/auth/callback`.
(route group `(auth)`.)

Rotas **protegidas** (`middleware` PROTECTED_PREFIXES + verificaÃ§Ã£o server-side):
- Candidato `/dashboard` (+ `/applications`, `/applications/[id]`, `/cv`, `/notifications`, `/profile`, `/settings`), `/onboarding`.
- Admin `/admin` (+ `/applications`, `/applications/[id]`, `/applications/new`, `/candidates`, `/candidates/[id]`, `/recruiters`, `/settings`).

Middleware tambÃ©m redireciona utilizadores autenticados para fora de `/login`, `/register`, `/forgot-password`. Layout `/dashboard` exige `profile_status==='submitted'`; `/admin` exige `requireAdmin`. **Todas** as pÃ¡ginas protegidas re-verificam identidade/permissÃ£o server-side; a proteÃ§Ã£o de rota no cliente/middleware **nÃ£o** Ã© a Ãºnica barreira.

### 1.3 API endpoints

| MÃ©todo | Rota | Auth | Notas |
|---|---|---|---|
| `GET` | `/api/resumes/[id]` | `getCurrentUser()` + RLS | Resolve `resumes` (RLS own/admin) â†’ `storage.createSignedUrl(path, 600s)` â†’ redirect. 401/404 consistentes. |
| `GET` | `/auth/callback` | pÃºblico (consome `code`/`token_hash`) | `exchangeCodeForSession` / `verifyOtp`; `safeRedirectPath(next)`; `type` cast (sem allowlist explÃ­cita de `type`). |

**Server Actions** (`"use server"`, tratadas como endpoints): ver lista completa na Fase 1 do histÃ³rico; resumo:
`loginAction, registerAction, forgotPasswordAction, updatePasswordAction, logoutAction, saveOnboardingDraft, submitOnboarding, uploadResumeAction, updateContactAction, changePasswordAction, withdrawConsentAction, grantConsentAction, withdrawApplicationAction, createApplicationAction, updateApplicationStatusAction, addApplicationNoteAction, markNotificationReadAction, markAllNotificationsReadAction, markNotificationReadFormAction, markAllNotificationsReadFormAction, setLocaleAction`.
Todas exigem `getCurrentUser()`; as de admin exigem `isAdmin()`; entradas validadas com **Zod**; erros devolvidos como mensagens genÃ©ricas (sem stack/DB errors ao utilizador); `console.error` apenas com `error.message` server-side (sem segredos).

### 1.4 Base de dados (Supabase Postgres)

9 tabelas, **RLS ativo em 9/9**, grants explÃ­citos, sem `recruiters` nem `administrative_logs` nativos (ver Â§4.6):

| Tabela | Dono | Leitura | Escrita | Notas |
|---|---|---|---|---|
| `profiles` | `id=auth.uid()` | own/admin | insert own; update own/admin | **sem restriÃ§Ã£o por coluna** (Â§SEC-014); `profile_status`, `email`, `locale` no mesmo row |
| `professional_profiles` | `user_id=auth.uid()` | own/admin | insert/update own/admin | |
| `resumes` | `user_id=auth.uid()` | own/admin | insert own; update own/admin | `storage_path` sem constraint de prefixo `auth.uid()` (Â§SEC-014); sem policy DELETE (app nÃ£o usa); `is_current` partial unique |
| `applications` | `user_id=auth.uid()` | own/admin | **sÃ³ admin** insert/update; candidato lÃª prÃ³prio | restriÃ§Ãµes `applications_submitted_at_check`; sem DELETE; retirada via RPC `withdraw_application` |
| `application_history` | via `applications.user_id` | own/admin | **sÃ³ admin** insert | sem update/delete |
| `application_notes` | admin | **sÃ³ admin** | **sÃ³ admin** insert | notas internas nunca expostas a candidato |
| `consents` | `user_id=auth.uid()` | own/admin | insert own; retirada via RPC `withdraw_consent` | **insert prÃ³prio sem restriÃ§Ã£o** (Â§SEC-014); sem policy de update; `consents_active_unique` partial |
| `notifications` | `user_id=auth.uid()` | own/admin | **sÃ³ admin** insert; update own/admin | update `with check` sÃ³ valida `user_id`, nÃ£o restringe campos (Â§SEC-014); `link` renderizado como `href` (Â§SEC-015); Realtime |
| `user_roles` | self/admin | self/admin | **nenhuma policy + sem grant** â†’ sÃ³ `service_role`/SQL | `role in ('admin')`; `unique(user_id,role)` |

**FunÃ§Ãµes `SECURITY DEFINER`** (todas com `set search_path=public`, `revoke all from public`):
- `public.is_admin()` â†’ verifica `user_roles.role='admin'` para `auth.uid()`; `grant execute to authenticated`. (Requerido p/ evitar recursÃ£o RLS; `auth.uid()` Ã© verificado, nÃ£o input do cliente.)
- `public.handle_new_user()` (trigger em `auth.users`) â†’ insere `profiles` `draft`; lÃª `raw_user_meta_data.full_name`; **nÃ£o** propaga role/admin; `on conflict do nothing`. `revoke all from public`.
- `public.withdraw_application(uuid)` â†’ exige `auth.uid()`, `where user_id=auth.uid()`, `for update`, status `pending_review|approved`, insere histÃ³rico. `grant to authenticated`.
- `public.withdraw_consent()` â†’ exige `auth.uid()`, `where user_id=auth.uid()`. `grant to authenticated`.
- `public.set_updated_at()` (trigger BEFORE UPDATE). `set search_path=public` no `is_admin`/`handle_new_user`/RPCs; `set_updated_at` nÃ£o precisa.

**Realtime:** publicaÃ§Ã£o `supabase_realtime` com `applications`, `application_history`, `profiles`, `notifications`. RLS aplica-se; eventos sÃ£o por-utilizador. Sem payloads cross-tenant verificados em runtime (pendente).

### 1.5 Storage (Supabase)

- Bucket **`resumes`** privado (`public=false`), `file_size_limit=5242880`, `allowed_mime_types={application/pdf}`. (O template sugere `candidate-cvs`; **mantido `resumes`** para nÃ£o quebrar app/migration; nÃ£o Ã© renomeado sem autorizaÃ§Ã£o.)
- Caminho por utilizador `auth.uid()/<uuid-aleatÃ³rio>.pdf` (`crypto.randomUUID()`); `upsert:false`; `contentType` forÃ§ado `application/pdf`.
- 4 policies em `storage.objects`: `resumes_storage_select_own_or_admin`, `..._insert_own`, `..._update_own`, `..._delete_own_or_admin`, baseadas em `(storage.foldername(name))[1]=auth.uid()::text or is_admin()`.
- Download sÃ³ por **signed URL** (10 min) emitido server-side apÃ³s check RLS. **Nunca** URL pÃºblica permanente. (Ver Â§SEC-012/Â§SEC-013.)

### 1.6 AutenticaÃ§Ã£o & sessÃ£o (Supabase Auth)

- Email/password; `signInWithPassword`; `signUp`; `resetPasswordForEmail`; `verifyOtp`; `exchangeCodeForSession`; `updateUser`; `signOut`. Email normalizado (`toLowerCase().trim()`). `mailer_autoconfirm=false` no projeto (email verification ativa) â€” recomendaÃ§Ã£o do template; **nÃ£o** verificado neste terminal (precisa SQL/dashboard do usuÃ¡rio).
- `getCurrentUser()` usa `supabase.auth.getUser()` (verificaÃ§Ã£o server-side do token), nÃ£o `getSession`. SessÃ£o em cookies via `@supabase/ssr`. Middleware renova sessÃ£o. (Detalhe de `httpOnly`/`secure` em Â§SEC-003.)
- `registerAction` **nÃ£o** aceita role do formulÃ¡rio; `handle_new_user` insere `draft`; admin sÃ³ por `user_roles` (service_role/SQL). `raw_user_meta_data.full_name` Ã© o Ãºnico campo lido de input nÃ£o confiÃ¡vel.
- `safeRedirectPath` para `next`. **Open redirect encontrado** (Â§SEC-002). `logoutAction` `signOut`. `forgotPasswordAction` resposta genÃ©rica. Login genÃ©rico (`invalidCredentials`); rate-limit do Supabase reportado como `rateLimited`. (Â§SEC-004/Â§SEC-005.)

### 1.7 AutorizaÃ§Ã£o & RBAC

- **PapÃ©is:** `anonymous`, `candidate`, `administrator` (admin = linha em `user_roles`). `requireUser`, `requireAdmin`, `isAdmin`, `isCurrentUserAdmin`. Admin nunca self-promovÃ­vel. **Deny-by-default** em RLS. Toda verificaÃ§Ã£o server-side + DB. Detalhamento em `ACCESS_CONTROL_MATRIX.md` (Fase 2/9).
- `applications` insert/update sÃ³ admin; retirada sÃ³ via RPC prÃ³pria; `application_notes` sÃ³ admin; `user_roles` sÃ³ service_role.

### 1.8 IntegraÃ§Ãµes externas

- **Supabase** (Auth + Postgres + Storage + Realtime). Cliente browser sÃ³ para **Realtime**; mutaÃ§Ãµes sÃ³ em Server Actions. **Sem `service_role`** no app (sÃ³ chave publishable/anon pÃºblica). 
- **Sem Claude API, n8n, e-mail transacional custom, S3, Stripe, LLM, webhooks** no cÃ³digo. (Template REACHLY Â§P/Â§PHASE6 â€” ver Â§8.)
- **Sem formulÃ¡rio de contacto server-side** (`/contact` renderiza e-mail; `NEXT_PUBLIC_CONTACT_EMAIL`). **Sem newsletter.**

### 1.9 VariÃ¡veis de ambiente

| VariÃ¡vel | Segredo? | Exposta? | Notas |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | nÃ£o | pÃºblica | URL do projeto |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **pÃºblica por design** | sim (`NEXT_PUBLIC_*`) | chave publishable; **nÃ£o** `service_role`. Fallback `NEXT_PUBLIC_SUPABASE_ANON_KEY`. |
| `NEXT_PUBLIC_SITE_URL` | nÃ£o | pÃºblica | para `emailRedirectTo`; `getSiteUrl` usa `Origin` header como fallback (ver Â§SEC-004 nota) |
| `NEXT_PUBLIC_CONTACT_EMAIL` | nÃ£o | pÃºblica | e-mail de contacto |
| `SUPABASE_SERVICE_ROLE_KEY` | **nÃ£o usado** | â€” | **nunca** expor; app nÃ£o precisa. |

`.gitignore` ignora `.env`, `.env.local`, `.env.*.local`, `*.pem`; sÃ³ `.env.example` tracked. **Nenhum segredo real neste repo.** `getSiteUrl` usa `NEXT_PUBLIC_SITE_URL` ou `Origin` header; recomenda-se fixar `NEXT_PUBLIC_SITE_URL` em produÃ§Ã£o e allowlist de `emailRedirectTo` no Supabase.

### 1.10 Dados sensÃ­veis (pessoais / profissionais)

- `profiles`: `full_name`, `email`, `phone`, `whatsapp`, `location`, `eircode`, `english_level`, `work_authorization`, `availability`, `locale`, `profile_status`.
- `professional_profiles`: `experience`, `previous_positions`, `years_of_experience`, `education`, `skills`, `preferred_*`, `employment_types`.
- `resumes`: `file_name`, `storage_path`, `mime_type`, `file_size` + **PDF no Storage** (mais sensÃ­vel).
- `applications`: `company_name`, `job_position`, `job_description`, `application_email`, `application_message`, `resume_id`, `status`, `submitted_at`, `approved_*`. `application_notes` (interno, admin-only). `application_history`.
- `consents`: `consent_type`, `policy_version`, `granted_at`, `withdrawn_at`. `POLICY_VERSION='1.0'`, `consent_type='data_processing_and_cv_sharing'`.
- `notifications`: `title`, `message`, `link`, `is_read`. `user_roles`.
- **Credenciais de auth** vivem em `auth.users` (Supabase), **nÃ£o** em `public.*`. Passwords nunca armazenados/logados pela app. `raw_user_meta_data.full_name`.
- **work_authorization** (direito de trabalho IE) Ã© sensÃ­vel; sÃ³ own/admin. **Nada pÃºblico.**

---

## 2. Controles fortes jÃ¡ presentes (nÃ£o sÃ£o achados)

1. **RLS deny-by-default** em 9/9 tabelas + **grants explÃ­citos** + `revoke` em funÃ§Ãµes; candidato sÃ³ acessa prÃ³prios dados; `application_notes` admin-only; `user_roles` nÃ£o escrevÃ­vel por authenticated; verificado `supabase/verify.sql`.
2. **`auth.uid()`** (nÃ£o ID do cliente) prova ownership; `with check` em update; `is_admin()` verifica `user_roles`.
3. **`SECURITY DEFINER` minimizado** com `set search_path=public`, `revoke all`, re-verifica `auth.uid()` e ownership; `for update`.
4. **Sem `service_role`** no app/browser; sÃ³ chave publishable pÃºblica.
5. **`getUser()`** server-side; `getCurrentUser` `server-only`; middleware + layouts + actions + RLS em camadas.
6. **Server Actions** com `requireUser`/`requireAdmin`; **Zod** server-side; mass-assignment evitado (campos picked; `id`=`auth.uid()`; `email`=`user.email`; `profile_status` server; `user_id` server); UUID; enums; caps de tamanho; `applications` nÃ£o escrevÃ­vel por candidato; status transitions `canTransition` + `.eq('status', current)` concorrÃªncia.
7. **`safeRedirectPath`** existe (mas Â§SEC-002); `next` validado; `forgotPassword` genÃ©rico; login genÃ©rico; nÃ£o revela conta em recuperaÃ§Ã£o; `signOut`.
8. **CSRF:** Next 15 server actions + origin checking + `SameSite=lax`. (NÃ£o hÃ¡ token CSRF manual; ver Â§SEC-003 ressalva `httpOnly`.)
9. **XSS:** React escaping; **sem `dangerouslySetInnerHTML`, `eval`, `new Function`, `innerHTML`, tokens em `localStorage`/`sessionStorage`, `document.cookie`**; saÃ­da filtrada; `server-only`. `next/font`. 
10. **Uploads:** `File` check; size â‰¤5MB; `.pdf` + `application/pdf` + **magic `%PDF-`**; nome removido/`slice(200)`; **nome aleatÃ³rio**; per-user path; `upsert:false`; bucket privado + policies; `contentType` forÃ§ado; nÃ£o executa uploads; nÃ£o confia em metadados PDF; signed URLs; sem path traversal (prefixo controlado pelo servidor + policy de folder). (Malware scan = Â§SEC-012; `Content-Disposition` = Â§SEC-013.)
11. **Open redirect:** `safeRedirectPath` + `url.origin` + base `origin` (mas Â§SEC-002).
12. **Erros:** genÃ©ricos ao utilizador; `console.error(error.message)`; sem stack/DB errors/secrets na resposta; `NextResponse` consistentes 401/404.
13. **`handle_new_user`** nÃ£o permite self-admin; `email` de auth; `full_name` trimmed; fallback.
14. **Consentimento GDPR base:** `consents` com `policy_version`, `withdrawn_at`, `granted_at`, partial unique; `withdraw_consent`; app exige consentimento ativo para candidatar; `getActiveConsent`. (Robustez Â§SEC-014; GDPR Â§7.)
15. **Status de candidatura honesto:** `submitted` sÃ³ quando admin regista submissÃ£o real + `submitted_at` (constraint + `canTransition` + `.eq('status',current)`); `application_history`; nunca "submitted" por candidato.
16. **DependÃªncias:** pinned; sem `dangerouslySetInnerHTML`; `server-only`; `strict` TS. (`eslint.ignoreDuringBuilds` Â§SEC-018; `npm audit` Â§7.)

---

## 3. Achados de seguranÃ§a (Findings)

Severidade: **Critical / High / Medium / Low**. Cada achado: descriÃ§Ã£o, componente, impacto, correÃ§Ã£o recomendada, verificaÃ§Ã£o, referÃªncia. **Nenhum achado Critical foi confirmado.** Os itens abaixo sÃ£o **nÃ£o** corrigidos nesta Fase 1 (auditoria precede mudanÃ§as).

| ID | Sev. | DescriÃ§Ã£o | Componente |
|---|---|---|---|
| SEC-002 | **High** | **Open redirect** em `safeRedirectPath` (bypass com `\`). | `src/lib/utils.ts`, `src/actions/auth.ts`, `src/app/auth/callback/route.ts` |
| SEC-006 | **High** | **Sem MFA para administradores.** | `src/lib/auth.ts`, `src/app/admin/*`, Supabase Auth |
| SEC-009 | **High** | **Sem workflow seguro de eliminaÃ§Ã£o de conta / erasure (GDPR).** | app + Supabase Auth + Storage |
| SEC-003 | Medium | **Cookies de sessÃ£o `httpOnly:false` + sem `secure`.** | `@supabase/ssr`, `src/lib/supabase/{server,middleware,client}.ts`, `src/actions/locale.ts` |
| SEC-001 | Medium | **Sem security headers / CSP** em `next.config.ts`. | `next.config.ts`, respostas HTTP |
| SEC-004 | Medium | **EnumeraÃ§Ã£o de conta no registo** (`auth.emailInUse`). | `src/actions/auth.ts` |
| SEC-005 | Medium | **Sem rate limiting / bot protection** ao nÃ­vel da app. | auth + server actions + `/api/resumes/[id]` + upload |
| SEC-007 | Medium | **Sem reauthentication para operaÃ§Ãµes sensÃ­veis** (`changePassword` sem senha atual; admin sem reauth). | `src/actions/settings.ts`, `src/actions/admin.ts`, `updatePasswordAction` |
| SEC-008 | Medium | **Sem invalidaÃ§Ã£o de sessÃµes** apÃ³s mudanÃ§a/recuperaÃ§Ã£o de password. | `src/actions/auth.ts`, `src/actions/settings.ts`, Supabase Auth |
| SEC-010 | Medium | **Sem exportaÃ§Ã£o / acesso / portabilidade de dados** (GDPR Art. 15/20). | app |
| SEC-011 | Medium | **Sem audit log administrativo persistente.** | DB + `src/actions/*` + `/api/resumes/[id]` |
| SEC-012 | Medium | **Sem malware scanning / quarantine** de CVs antes de processamento admin. | `uploadResumeAction`, Storage, `/admin/*`, `/api/resumes/[id]` |
| SEC-014 | Medium | **RLS sem restriÃ§Ã£o por coluna â†’ mass assignment / proteÃ§Ã£o de campos admin.** | `supabase/migrations/0001_init.sql` policies |
| SEC-013 | Low | **Signed URL sem `Content-Disposition: attachment`.** | `/api/resumes/[id]/route.ts` |
| SEC-015 | Low | **`notification.link` renderizado como `href` sem sanitizaÃ§Ã£o.** | `src/app/dashboard/notifications/page.tsx` |
| SEC-016 | Low | **Cookie `reachly_locale` sem `secure`, `httpOnly=false`.** | `src/actions/locale.ts` |
| SEC-017 | Low | **Password policy fraca (mÃ­n. 8, sem complexidade).** | `src/lib/validations/auth.ts`, Supabase Auth |
| SEC-018 | Low | **`eslint.ignoreDuringBuilds: true`.** | `next.config.ts` |
| SEC-019 | Low | **Request size limits incompletos; sem CORS explÃ­cito (default seguro); `type` em `/auth/callback` sem allowlist.** | `next.config.ts`, `src/app/auth/callback/route.ts` |

### SEC-001 â€” Sem security headers / CSP (Medium)
- **DescriÃ§Ã£o:** `next.config.ts` nÃ£o define `headers()`. Nenhum `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`/`frame-ancestors`, `Permissions-Policy`.
- **Componente:** `next.config.ts`; respostas HTTP globais.
- **Impacto:** clickjacking; MIME sniffing; vazamento de referrer; injeÃ§Ã£o de script se um sink XSS surgir; embedding nÃ£o controlado. Hoje nÃ£o hÃ¡ XSS conhecido, mas defense-in-depth ausente.
- **CorreÃ§Ã£o:** adicionar `async headers()` com CSP restritiva (e `frame-ancestors 'none'`, `X-Frame-Options: DENY`), HSTS (`max-age`, `includeSubDomains`, `preload`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`. CSP precisa permitir Supabase (`connect-src https://<project-ref>.supabase.co wss://...`, `img-src`, `font-src`, `style-src`), Next inline scripts (usar `nonce` ou `strict-dynamic`), sem `unsafe-eval` em prod. RecomendaÃ§Ã£o alinhada REACHLY Â§9/Â§13.
- **VerificaÃ§Ã£o:** `curl -I` em rotas; testar que `<iframe>` Ã© bloqueado; CSP report-only primeiro; testes e2e sem violaÃ§Ãµes.
- **Ref:** OWASP ASVS V14.4/V14.5; Top10 A05; REACHLY Â§9,Â§13.

### SEC-002 â€” Open redirect em `safeRedirectPath` (High)
- **DescriÃ§Ã£o:** `safeRedirectPath(value, fallback)` sÃ³ verifica `typeof==='string'`, `value.startsWith('/')` e `!value.startsWith('//')`. **NÃ£o** rejeita `\`. A especificaÃ§Ã£o WHATWG URL trata `\` como `/`. Verificado em runtime Node: `new URL('/\\evil.com','http://localhost').href === 'http://evil.com/'`. Em `/auth/callback`, `nextPath=safeRedirectPath(...)` e depois `NextResponse.redirect(new URL(nextPath, url.origin))`. `?next=/\evil.com` â†’ `http://evil.com`. `loginAction` faz `redirect(nextPath)`; o `Location` resultante `/\evil.com` Ã© normalizado pelo browser para `//evil.com`. 
- **Componente:** `src/lib/utils.ts:safeRedirectPath`; `src/actions/auth.ts` (`loginAction`, `next`); `src/app/auth/callback/route.ts`.
- **Impacto:** redirect pÃ³s-autenticaÃ§Ã£o para site externo controlado por atacante (phishing, roubo de credenciais na pÃ¡gina falsa, CSRF/SSRF-style, perda de confianÃ§a). A app **nÃ£o** anexa tokens a `next`, mas o redirect pÃ³s-login para terceiros Ã©, por si, vulnerabilidade de open redirect (OWASP Unvalidated Redirects & Forwards).
- **CorreÃ§Ã£o:** validaÃ§Ã£o robusta â€” rejeitar `\`; rejeitar `//` e `/\`; construir `new URL(value, base)` e exigir `u.origin===base.origin`; retornar apenas `pathname+search+hash` interno; allowlist opcional de prefixos; `try/catch`. Aplicar em `safeRedirectPath` e reusar em `login` + `callback` + notifications (Â§SEC-015). 
- **VerificaÃ§Ã£o:** testes unitÃ¡rios `safeRedirectPath('/\\evil.com')===fallback`, `('//evil.com')`, `('javascript:...')`, `('/ok?x=1')`, `('/\n//evil')`, `('https://evil.com')`; teste de integraÃ§Ã£o `GET /auth/callback?next=/\evil.com&...` nÃ£o redireciona para origem externa; `loginAction` com `next` malicioso.
- **Ref:** OWASP Top10 A01 (Broken Access Control) / Unvalidated Redirects & Forwards; ASVS V5.1.5/V14.1; REACHLY Â§8.

### SEC-003 â€” Cookies de sessÃ£o `httpOnly:false` + sem `secure` (Medium)
- **DescriÃ§Ã£o:** `@supabase/ssr@0.12.7` `DEFAULT_COOKIE_OPTIONS = { path:'/', sameSite:'lax', httpOnly:false, maxAge:400d }` (sem `secure`). A app nÃ£o sobrepÃµe. A sessÃ£o `sb-*-auth-token` fica em `document.cookie`, legÃ­vel por JS; cookie pode ser enviado em HTTP em deploy nÃ£o-TLS. `setLocaleAction` tambÃ©m `secure` ausente (e `httpOnly:false`, mas cookie nÃ£o sensÃ­vel).
- **Componente:** `node_modules/@supabase/ssr` (defaults); `src/lib/supabase/server.ts`, `src/lib/supabase/middleware.ts`, `src/lib/supabase/client.ts`; `src/actions/locale.ts`.
- **Impacto:** sem `httpOnly`, qualquer XSS (ou JS de terceiros) exfiltra o JWT de sessÃ£o â†’ sequestro de conta; sem `secure`, exposiÃ§Ã£o em transporte nÃ£o criptografado; `SameSite=lax` mitiga CSRF. Hoje **sem** sink XSS conhecido e produÃ§Ã£o exige HTTPS; risco residual. Requirement REACHLY Â§4 exige cookies seguros HTTP-only.
- **CorreÃ§Ã£o:** definir `secure: process.env.NODE_ENV==='production'`; **HTTPS obrigatÃ³rio** (HSTS Â§SEC-001); avaliar `httpOnly:true` para o cookie de sessÃ£o. **Ressalva honesta:** `@supabase/ssr` usa cookie nÃ£o-`httpOnly` por design para `createBrowserClient` ler token p/ Realtime. `httpOnly:true` exige nÃ£o ler token no browser e fornecer JWT p/ Realtime por outro meio (ex.: `realtime.setAuth` com token obtido server-side), ou aceitar e documentar o tradeoff. No mÃ­nimo, **`secure`** + `sameSite` + HSTS + **eliminar XSS**. `reachly_locale`: `secure:true`, manter `httpOnly:false` (nÃ£o sensÃ­vel). 
- **VerificaÃ§Ã£o:** `Set-Cookie` mostra `Secure; SameSite=Lax` (+`HttpOnly` se aplicado); produÃ§Ã£o sÃ³ HTTPS; teste que JS nÃ£o consegue ler cookie (se `httpOnly`); Realtime ainda funciona.
- **Ref:** OWASP ASVS V3.4/V3.3; Top10 A02/A07; REACHLY Â§4.1.

### SEC-004 â€” EnumeraÃ§Ã£o de conta no registo (Medium)
- **DescriÃ§Ã£o:** `registerAction` retorna `t('auth.emailInUse')` quando Supabase indica `already registered|already exists`. Combinado com `mailer_autoconfirm=false`, permite descobrir se um e-mail tem conta. **Forgot-password** Ã© genÃ©rico; **login** Ã© genÃ©rico. 
- **Componente:** `src/actions/auth.ts:registerAction`.
- **Impacto:** enumeraÃ§Ã£o de contas; base para phishing/credential stuffing. REACHLY Â§B exige prevenir account enumeration.
- **CorreÃ§Ã£o:** resposta uniforme ("verifique seu e-mail / se pudermos criar conta..."), nÃ£o distinguir `emailInUse`; recorrer ao fluxo Supabase que envia e-mail sem revelar; manter `forgotPassword` genÃ©rico; rate limiting (Â§SEC-005); CAPTCHA. 
- **VerificaÃ§Ã£o:** `registerAction` mesma resposta para e-mail novo vs jÃ¡ existente; sem timing grosseiro; teste.
- **Ref:** OWASP ASVS V2.2/V2.5; Top10 A07; REACHLY Â§B/Â§C/Â§D.
- **Nota `getSiteUrl`:** `Origin` header usado como fallback para `emailRedirectTo`. Recomenda-se fixar `NEXT_PUBLIC_SITE_URL` em prod + allowlist de redirect no Supabase Auth. (Sem evidÃªncia de exploraÃ§Ã£o; defesa em profundidade.)

### SEC-005 â€” Sem rate limiting / bot protection (Medium)
- **DescriÃ§Ã£o:** Nenhuma camada de rate limiting na app para `login`, `register`, `forgotPassword`, `updatePassword`, upload de CV, `changePassword`, `withdrawConsent`, server actions admin, `/api/resumes/[id]`, `setLocale`. SÃ³ se confia em Supabase Auth built-in (nÃ£o configurado no repo; nÃ£o verificado). Sem CAPTCHA/anti-bot. Sem `Retry-After`. `markAllNotificationsRead`/`setLocale` ilimitados.
- **Componente:** `src/actions/*`, `src/app/api/resumes/[id]/route.ts`, Supabase Auth.
- **Impacto:** brute force/credential stuffing; enumeraÃ§Ã£o; spam de registo; DoS por upload repetido; abuso de signed URLs; escrita repetida.
- **CorreÃ§Ã£o:** aplicar rate limiting (Supabase Auth settings + app-level; ex.: `@upstash/ratelimit`/KV; janelas por IP+email+user+action; `429` + `Retry-After`); **nÃ£o** lockout que permite DoS a legÃ­timos (REACHLY Â§12); CAPTCHA nos pontos pÃºblicos; idempotÃªncia (Â§REACHLY Â§P); documentar limites configurÃ¡veis. 
- **VerificaÃ§Ã£o:** testes que N+1Âº pedido â†’ `429`; limites independentes IP vs conta; sem lockout permanente; legÃ­timos nÃ£o bloqueados. 
- **Ref:** OWASP ASVS V11.1/V2.4; Top10 A04/A07; API4; REACHLY Â§12.

### SEC-006 â€” Sem MFA para administradores (High)
- **DescriÃ§Ã£o:** `requireAdmin` verifica sÃ³ `user_roles`; login admin = password. Sem `aal`/MFA. `/admin/*` e `createApplicationAction`/`updateApplicationStatusAction`/`addApplicationNoteAction` nÃ£o exigem segundo fator nem reauth. 
- **Componente:** `src/lib/auth.ts`, `src/app/admin/layout.tsx`, `src/actions/admin.ts`, Supabase Auth.
- **Impacto:** um admin com password comprometida â†’ acesso total a dados de candidatos + CVs + operaÃ§Ãµes admin. REACHLY Â§L/Â§3 exigem **MFA obrigatÃ³rio para admin**. 
- **CorreÃ§Ã£o:** Supabase Auth **MFA (TOTP)**; exigir `aal2` (`supabase.auth.mfa.getAuthenticatorAssuranceLevel`) em `requireAdmin` + rotas admin + actions admin; enroll/verify; sessÃµes admin mais curtas; **reauth** para operaÃ§Ãµes crÃ­ticas (Â§SEC-007); separar duties; nunca self-promotion. Documentar; **nÃ£o** alegar compliance sem verificaÃ§Ã£o. 
- **VerificaÃ§Ã£o:** admin sem aal2 â†’ bloqueado; admin com TOTP â†’ aal2; non-admin â†’ bloqueado; testes. 
- **Ref:** OWASP ASVS V2.8; Top10 A07; API2; REACHLY Â§3,Â§L.

### SEC-007 â€” Sem reauthentication para operaÃ§Ãµes sensÃ­veis (Medium)
- **DescriÃ§Ã£o:** `changePasswordAction` (settings) faz `updateUser({password})` numa sessÃ£o autenticada **sem verificar a senha atual**. `withdrawConsentAction`, `updateContactAction`, operaÃ§Ãµes admin crÃ­ticas nÃ£o exigem reauth. `updatePasswordAction` (recovery) depende da sessÃ£o derivada do link de recuperaÃ§Ã£o. 
- **Componente:** `src/actions/settings.ts`, `src/actions/auth.ts`, `src/actions/admin.ts`, `src/actions/applications.ts`.
- **Impacto:** com uma sessÃ£o roubada/curta deixada aberta, atacante muda senha/e-mail/retira consentimento/executa admin sem re-provar identidade. 
- **CorreÃ§Ã£o:** exigir senha atual (re-auth via `signInWithPassword`) em `changePassword`; exigir reauth/recent `aal2` para retirada de consentimento, mudanÃ§a de e-mail, eliminaÃ§Ã£o de conta, operaÃ§Ãµes admin crÃ­ticas; limitar janela. 
- **VerificaÃ§Ã£o:** `changePassword` sem senha atual correta falha; reauth exigido; testes. 
- **Ref:** OWASP ASVS V2.1/V4.3; Top10 A07; REACHLY Â§4.1,Â§K,Â§L.

### SEC-008 â€” Sem invalidaÃ§Ã£o de sessÃµes apÃ³s mudanÃ§a/recuperaÃ§Ã£o de password (Medium)
- **DescriÃ§Ã£o:** ApÃ³s `updatePasswordAction`/`changePasswordAction`, nÃ£o hÃ¡ `signOut({scope:'global'})`/revogaÃ§Ã£o de refresh tokens nem expiraÃ§Ã£o de outras sessÃµes. Sem evidÃªncia de `auth.admin.signOut`. 
- **Componente:** `src/actions/auth.ts`, `src/actions/settings.ts`, Supabase Auth.
- **Impacto:** sessÃµes antigas/roubadas permanecem vÃ¡lidas apÃ³s o utilizador tentar recuperar a conta. REACHLY Â§4 exige invalidar sessÃµes relevantes. 
- **CorreÃ§Ã£o:** revogar outras sessÃµes apÃ³s mudanÃ§a/recuperaÃ§Ã£o (Supabase `signOut` scope global; ou `auth.admin` server-side com service_role em server-only); documentar. 
- **VerificaÃ§Ã£o:** apÃ³s mudanÃ§a, sessÃ£o antiga nÃ£o consegue `getUser()`; testes. 
- **Ref:** OWASP ASVS V3.5; Top10 A07; REACHLY Â§4.1.

### SEC-009 â€” Sem workflow seguro de eliminaÃ§Ã£o de conta / erasure (High, GDPR)
- **DescriÃ§Ã£o:** NÃ£o hÃ¡ `deleteUser`, server action de eliminaÃ§Ã£o, policy DELETE para utilizador, ou processo documentado. FK `on delete cascade` existe em `auth.usersâ†’profilesâ†’...`, mas nada chama a eliminaÃ§Ã£o de `auth.users`. Sem retenÃ§Ã£o. 
- **Componente:** app + Supabase Auth + Storage; GDPR Art. 17. 
- **Impacto:** incapacidade de cumprir direito ao apagamento; dados pessoais + CVs retidos indefinidamente; reclamaÃ§Ãµes Ã  autoridade (Ireland: DPC); falha REACHLY Â§10/Â§K. 
- **CorreÃ§Ã£o:** workflow seguro (reauth Â§SEC-007 + confirmaÃ§Ã£o + rate limit Â§SEC-005 + audit log Â§SEC-011); server-only `auth.admin.deleteUser` (service_role) + apagar objetos do Storage `resumes/<uid>/*`; cascade; polÃ­tica de retenÃ§Ã£o documentada; verificar CVs em `applications.resume_id` (`on delete set null`); `DATA_RETENTION_POLICY.md`. **NÃ£o** apagar sem autorizaÃ§Ã£o. 
- **VerificaÃ§Ã£o:** conta + dados + CVs removidos; cascade; sem residual; testes em staging sintÃ©tico. 
- **Ref:** GDPR Art.17; OWASP ASVS V8; REACHLY Â§10,Â§K.

### SEC-010 â€” Sem exportaÃ§Ã£o / acesso / portabilidade de dados (Medium, GDPR)
- **DescriÃ§Ã£o:** Sem endpoint/action de exportaÃ§Ã£o; utilizador nÃ£o pode obter cÃ³pia estruturada dos seus dados + CV. CorreÃ§Ã£o de dados existe (`updateContact`, onboarding); acesso por leitura existe no UI. 
- **Componente:** app. **Impacto:** GDPR Art.15/20. **CorreÃ§Ã£o:** export (JSON/CSV + CV) server-side own-data; rate limit; audit. **VerificaÃ§Ã£o:** export completo e correto; sÃ³ prÃ³prio. **Ref:** GDPR; REACHLY Â§10.

### SEC-011 â€” Sem audit log administrativo persistente (Medium)
- **DescriÃ§Ã£o:** Sem `administrative_logs`/`audit_logs`. AÃ§Ãµes admin e eventos de seguranÃ§a nÃ£o registados imutÃ¡velmente; `application_history` regista sÃ³ status; `console.error` nÃ£o Ã© auditoria; sem CV-download logging; sem login events; sem correlation ID. (REACHLY referencia `administrative_logs`; nÃ£o existe.) 
- **Componente:** DB + `src/actions/*` + `/api/resumes/[id]/route.ts`. 
- **Impacto:** sem investigaÃ§Ã£o forense; nÃ£o detetar escalada de privilÃ©gios; nÃ£o provar `submitted`; REACHLY Â§11. 
- **CorreÃ§Ã£o:** tabela `audit_logs` append-only (sem update/delete policy/grant; insert via `SECURITY DEFINER`); event_type, actor_id, target, timestamp, outcome, `correlation_id`; registar login/fail (Supabase), admin actions, profile access by admin, **CV downloads**, application creation/status, permission changes, account deletion; **nunca** secrets/tokens/full docs; alertas. 
- **VerificaÃ§Ã£o:** eventos registados; ordinÃ¡rios nÃ£o modificam; testes. **Ref:** REACHLY Â§11; OWASP ASVS V7; GDPR Art.30.

### SEC-012 â€” Sem malware scanning / quarantine de CVs (Medium)
- **DescriÃ§Ã£o:** CV PDF Ã© validado (tipo, `%PDF-`, tamanho, privado, nome aleatÃ³rio, signed URL) mas **nÃ£o** verificado por malware antes de administraÃ§Ã£o. CVs sÃ£o entregues a admins; PDFs podem conter JS/embedded/exploraÃ§Ã£o. REACHLY Â§F exige "malware scanning or quarantine before administrative processing". 
- **Componente:** `uploadResumeAction`, Storage `resumes`, `/admin/*`, `/api/resumes/[id]`. 
- **Impacto:** admin abre CV malicioso no browser/leitor â†’ exploraÃ§Ã£o client-side; contaminaÃ§Ã£o. 
- **CorreÃ§Ã£o:** quarantine + scanner (ex.: ClamAV worker) antes de `is_current`/visibilidade admin; servir sÃ³ `Content-Disposition: attachment` (Â§SEC-013); nÃ£o renderizar inline; sandbox; nÃ£o executar; nÃ£o confiar em metadados; documentar. 
- **VerificaÃ§Ã£o:** EICAR/test malicioso bloqueado; admin nÃ£o vÃª atÃ© aprovado; download forÃ§ado. **Ref:** REACHLY Â§F; OWASP Top10; ASVS V12.

### SEC-013 â€” Signed URL sem `Content-Disposition: attachment` (Low)
- **DescriÃ§Ã£o:** `createSignedUrl(path, 600)` sem `{ download:true }`. Browser pode renderizar PDF inline; qualquer JS em PDF poderia correr no contexto de origem Supabase. 
- **Componente:** `src/app/api/resumes/[id]/route.ts`. **Impacto:** residual XSS/clickjacking no PDF. 
- **CorreÃ§Ã£o:** `createSignedUrl(path, 600, { download: true })` ou `{ download: fileName }`. **VerificaÃ§Ã£o:** resposta com `Content-Disposition: attachment`. **Ref:** REACHLY Â§F/Â§7; OWASP ASVS V12.

### SEC-014 â€” RLS sem restriÃ§Ã£o por coluna â†’ mass assignment / proteÃ§Ã£o de campos admin (Medium)
- **DescriÃ§Ã£o:** RLS verifica ownership de **linha**, nÃ£o **colunas**. Exemplos reais: `profiles_update_own...with check(id=auth.uid() or is_admin())` permite candidato alterar `profile_status`, `email`, `locale`, `created_at`? (created_at tem default; sem policy coluna, update permite; `set_updated_at` sobrepÃµe `updated_at`; `id` nÃ£o pode mudar para outro por `with check`, mas pode... `id=auth.uid()`; `email` sim). `consents_insert_own` permite inserir `consent_type`/`policy_version`/`withdrawn_at` arbitrÃ¡rios â†’ consentimento forjado. `notifications_update_own...with check(user_id=auth.uid()...)` permite alterar `title`/`message`/`link`/`is_read` na prÃ³pria. `resumes_update_own` permite alterar `storage_path`, `file_name`, `mime_type`, `file_size`, `is_current`. **App** mitiga usando Server Actions + Zod + campos picked, mas **DB nÃ£o**. REACHLY Â§6 exige "protect administrative fields from candidate modification" + "prevent unauthorized ownership changes" + mass assignment. 
- **Componente:** `supabase/migrations/0001_init.sql` policies. **NÃ£o** hÃ¡ hoje caminho conhecido de escalada cross-tenant (ownership reforÃ§ado; `user_roles` nÃ£o escrevÃ­vel; `applications` admin-only; storage policy reforÃ§a folder + `auth.uid`), mas a defesa em profundidade no DB estÃ¡ incompleta. 
- **CorreÃ§Ã£o:** `with check` coluna-especÃ­fica; triggers `BEFORE UPDATE` que `raise` se non-admin muda campos admin (`profile_status`, `email`, `user_id`, `is_admin`, `status`...); **restringir `consents` insert** (sÃ³ via server action/RPC `SECURITY DEFINER`; `withdrawn_at` null; `policy_version` allowlist; `consent_type` allowlist); `notifications` update sÃ³ `is_read` para nÃ£o-admin (ou sÃ³ via RPC); `resumes` constraint/trigger `storage_path like (auth.uid()||'/%')`; considerar `revoke insert,update` + RPC server-only. **NÃ£o quebrar** fluxos que usam `authenticated` (app server usa JWT do user!) â€” ver nota. 
- **Nota honesta:** o servidor Next usa `createServerClient` com o JWT do utilizador (role `authenticated`), **nÃ£o** `service_role`. Logo, um simples `revoke` quebraria a app. A correÃ§Ã£o robusta Ã© triggers + `SECURITY DEFINER` RPC + server actions, ou rotear escritas sensÃ­veis por `service_role` server-only. **NÃ£o aplicado nesta fase; requer migration aditiva + testes RLS (pgTAP) em staging.** 
- **VerificaÃ§Ã£o:** testes RLS como candidato/admin/anon; tentativas de alterar campos admin falham; forja de consentimento falha; ownership nÃ£o muda. **Ref:** OWASP Top10 A01; API3 (BOPLA); ASVS V4; REACHLY Â§6,Â§8.

### SEC-015 â€” `notification.link` renderizado como `href` sem sanitizaÃ§Ã£o (Low)
- **DescriÃ§Ã£o:** `<Link href={notification.link}>`. Notifications sÃ³ insert-admin (RLS) + app usa `/dashboard/...`, mas um admin comprometido pode inserir `javascript:`/`//evil`. React escapa texto, **nÃ£o** sanitiza esquema de URL. 
- **Componente:** `src/app/dashboard/notifications/page.tsx`. **Impacto:** XSS/open redirect se admin malicioso. **CorreÃ§Ã£o:** `safeRedirectPath`-style; permitir sÃ³ caminhos internos `/...`; ou `rel="noopener"` + esquema allowlist. **VerificaÃ§Ã£o:** `javascript:`/externo rejeitado. **Ref:** REACHLY Â§8; OWASP ASVS V5.1.5.

### SEC-016 â€” Cookie `reachly_locale` sem `secure`, `httpOnly=false` (Low)
- **DescriÃ§Ã£o:** `setLocaleAction` `store.set(LOCALE_COOKIE, locale, {path:'/', maxAge, sameSite:'lax', httpOnly:false})`. Sem `secure`. **Componente:** `src/actions/locale.ts`. **Impacto:** baixo (nÃ£o sensÃ­vel); transporte inseguro. **CorreÃ§Ã£o:** `secure:true` em prod; `httpOnly` opcional. **VerificaÃ§Ã£o:** `Set-Cookie ... Secure`. **Ref:** OWASP ASVS V3.4.

### SEC-017 â€” Password policy fraca (Low)
- **DescriÃ§Ã£o:** `createRegisterSchema`/`createUpdatePasswordSchema` mÃ­n. **8**, mÃ¡x. 72; sem complexidade; Supabase Auth policy nÃ£o verificada. `changePassword` tambÃ©m mÃ­n. 8. 
- **Componente:** `src/lib/validations/auth.ts`, Supabase Auth. **Impacto:** passwords fracas â†’ brute force. **CorreÃ§Ã£o:** comprimento â‰¥12 + lista de passwords comuns (ex.: `haveibeenpwned` k-anonymity); `max` 72; Supabase policy; nÃ£o impor regras que reduzam entropia excessivamente. **VerificaÃ§Ã£o:** passwords curtas/comuns rejeitadas. **Ref:** OWASP ASVS V2.1; REACHLY Â§3.

### SEC-018 â€” `eslint.ignoreDuringBuilds: true` (Low)
- **DescriÃ§Ã£o:** `next.config.ts`. Build nÃ£o falha em lint. **Impacto:** issues de qualidade/seguranÃ§a podem passar; nÃ£o Ã© vuln por si. **CorreÃ§Ã£o:** `ignoreDuringBuilds:false` + lint em CI; `tsc --noEmit` jÃ¡ em `typecheck`. **VerificaÃ§Ã£o:** build falha em lint; CI. **Ref:** REACHLY Â§13.

### SEC-019 â€” Request size limits incompletos; CORS default; `type` sem allowlist (Low / informative)
- **DescriÃ§Ã£o:** `serverActions.bodySizeLimit='6mb'`; CV â‰¤5MB; caps Zod; sem limites por-rota explÃ­citos. **CORS:** sem config â†’ Next same-origin default (nÃ£o hÃ¡ `Access-Control-Allow-Origin` permissivo; **nÃ£o** Ã© achado). `/auth/callback` `type` cast sem allowlist; `safeRedirectPath` cobre `next`. 
- **Impacto:** baixo. **CorreÃ§Ã£o:** limites por rota; allowlist `type`; CORS explÃ­cito restritivo se alguma rota precisar. **VerificaÃ§Ã£o:** payloads grandes rejeitados; CORS restrito. **Ref:** API4; REACHLY Â§8/Â§13.

---

## 4. Cobertura por requisito do REACHLY (honesta)

### 4.1 Fases vs estado
- **Fase 1 Discovery:** concluÃ­da (este doc). **Fase 2 Threat modeling & access-control mapping:** `ACCESS_CONTROL_MATRIX.md` + STRIDE resumido abaixo (Â§4.3); pendente entregÃ¡vel formal. **Fase 3 DB/RLS/Storage hardening:** controles jÃ¡ fortes; lacunas Â§SEC-014/Â§SEC-012/Â§SEC-013 + `audit_logs` Â§SEC-011; migration aditiva pendente. **Fase 4 Auth/session:** forte; lacunas Â§SEC-003/Â§SEC-004/Â§SEC-005/Â§SEC-006/Â§SEC-007/Â§SEC-008/Â§SEC-017. **Fase 5 Frontend/API/backend:** forte; Â§SEC-001/Â§SEC-002/Â§SEC-015/Â§SEC-018/Â§SEC-019. **Fase 6 AI/automation:** Â§8. **Fase 7 GDPR:** base Â§7; lacunas Â§SEC-009/Â§SEC-010/Â§SEC-011 + docs. **Fase 8 Tests:** testes existentes + plano Â§7; pgTAP/RLS pendente. **Fase 9 Docs:** `SECURITY_AUDIT.md` (este) + `SECURITY_ARCHITECTURE.md`, `SECURITY_POLICIES.md`, `INCIDENT_RESPONSE.md`, `DATA_RETENTION_POLICY.md`, `ACCESS_CONTROL_MATRIX.md`, `SECURITY_TEST_REPORT.md`, `.env.example`.

### 4.2 ASVS 5.0 â€” resumo por capÃ­tulo (nÃ£o Ã© checklist completo)
V1 Architecture Â· V2 Authentication (Â§SEC-004/6/7/8/17) Â· V3 Session (Â§SEC-003) Â· V4 Access Control (Â§SEC-002/14; RLS) Â· V5 Validation/Sanitization/Encoding (Zod; XSS-safe; Â§SEC-002/15/19) Â· V6 Cryptography (Supabase; HTTPS; Â§SEC-003; sem crypto custom) Â· V7 Errors/Logging (Â§SEC-011; erros genÃ©ricos) Â· V8 Data Protection (Â§SEC-009/10; RLS; privacy) Â· V9 Communications (HTTPS; Â§SEC-001/3) Â· V10 Malicious Code (sem eval; dependÃªncias) Â· V11 Business Logic (status; consent; Â§SEC-005/14) Â· V12 Files/Resources (Â§SEC-012/13; Â§1.5) Â· V13 API (Â§1.3; auth; sizes) Â· V14 Configuration (Â§SEC-001/18; env; Â§1.9). **NÃ£o** hÃ¡ verificaÃ§Ã£o formal ASVS; nÃ£o alegar compliance.

### 4.3 Threat model (STRIDE resumido) â†’ ver `ACCESS_CONTROL_MATRIX.md`
- **Spoofing:** session hijack (Â§SEC-003), admin pwd (Â§SEC-006), self-admin tentativa (bloqueado `user_roles`), `handle_new_user` nÃ£o copia role, forgot reset abuse (Â§SEC-005/8). 
- **Tampering:** mass assignment (Â§SEC-014), status tampering (applications admin-only + RPC + `canTransition` + `.eq` + constraint), `storage_path` (Â§SEC-014), `next` open redirect (Â§SEC-002), `notification.link` (Â§SEC-015). 
- **Repudiation:** sem audit log (Â§SEC-011), `application_history` parcial. 
- **Information disclosure:** cross-tenant (RLS; sem sink conhecido), internal notes admin-only, `getUser`, erros genÃ©ricos, nÃ£o expor secrets, `email`/`work_authorization` own-only, `getMyProfile` own; `select('*')` own; `auth.emailInUse` (Â§SEC-004); `httpOnly` (Â§SEC-003). 
- **DoS:** rate limiting (Â§SEC-005), size limits, RLS perf, no lockout. 
- **Elevation of privilege:** `user_roles` sÃ³ service_role, `is_admin`, requireAdmin + `aal2` (Â§SEC-006), `withdraw_*` prÃ³prio, `for update`.

### 4.4 Roles & verificaÃ§Ã£o
`anonymous` / `candidate` / `administrator`. Toda permissÃ£o server + DB. (matriz detalhada `ACCESS_CONTROL_MATRIX.md`.)

### 4.5 `recruiters` (template) 
**NÃ£o existe** tabela `recruiters`. `/admin/recruiters` Ã© **view derivada** de `applications` (agrega empresa/mÃ©todo/candidatos; `requireAdmin` + RLS; **sem export**). NÃ£o hÃ¡ CRUD de recruiter secrets. REACHLY Â§O/Â§6: recomenda-se, se no futuro for adicionada `recruiters`, RLS admin-only + audit + sem export + sem secrets em campos claros. **NÃ£o hÃ¡ contato `recruiter_email` acionÃ¡vel por IA** (Â§8). 

### 4.6 `administrative_logs` (template) 
**NÃ£o existe.** `application_history` â‰  audit. Recomendado `audit_logs` Â§SEC-011. 

### 4.7 VerificaÃ§Ã£o do Supabase (jÃ¡ feita pelo usuÃ¡rio; nÃ£o re-executada aqui)
`supabase/verify.sql` executado: **9/9** tabelas, RLS **9/9**, **5/5** funÃ§Ãµes, trigger `on_auth_user_created`, bucket `resumes` privado 5MB `application/pdf`, **4/4** `resumes_storage_*`, Realtime 4 tabelas. `mailer_autoconfirm=false`. (Recomenda-se re-rodar + pgTAP RLS em staging.)

---

## 5. Severidade, ordem de correÃ§Ã£o e release gate

**Critical:** nenhum confirmado. **High:** SEC-002 (open redirect), SEC-006 (admin MFA), SEC-009 (erasure). **Medium:** SEC-001,003,004,005,007,008,010,011,012,014. **Low:** SEC-013,015,016,017,018,019.

**Ordem recomendada (Fases seguintes):** Fase 3 (RLS coluna Â§SEC-014 + `audit_logs` Â§SEC-011 + Storage Â§SEC-012/13 + migration aditiva; **sem** destrutivos) â†’ Fase 4 (Â§SEC-004,005,006,007,008,017; Â§SEC-003) â†’ Fase 5 (Â§SEC-001,002,015,018,019) â†’ Fase 6 (Â§8) â†’ Fase 7 (GDPR Â§SEC-009/010 + docs) â†’ Fase 8 (testes RLS/pgTAP, uploads, authz, API; `npm audit`, secret scan; `npm test`, `typecheck`, `build`) â†’ Fase 9 (docs).

**Release gate (REACHLY Â§16):** nenhum Critical; High resolvido ou aceite formal documentado; RLS+grants revistos; Storage privado+testado; **admin MFA**; authz em APIs; **sem segredos no bundle**; auth/authz + upload tests; `npm audit`+secret scan revistos; backup/recovery documentado; incident response; **nÃ£o** alegar "seguro/compliant"; documentar o que nÃ£o foi implementado/verificado. **Hoje: portÃ£o NÃƒO atingido** (ver lacunas). 

---

## 6. Estado de verificaÃ§Ã£o nesta Fase 1

- Estado inicial preservado; **nenhuma alteraÃ§Ã£o** nesta fase. `npm run typecheck`, `npm test`, `npm run build` passavam (referÃªncia); re-executar apÃ³s mudanÃ§as.
- VerificaÃ§Ãµes pontuais executadas nesta auditoria: `@supabase/ssr` `DEFAULT_COOKIE_OPTIONS` (httpOnly:false/sem secure); `new URL('/\\evil.com', base) â†’ http://evil.com/`; ausÃªncia de `service_role`; ausÃªncia de `dangerouslySetInnerHTML/eval/innerHTML/localStorage/sessionStorage/document.cookie`; `.env*` gitignore; `git` limpo.
- **Pendente (nÃ£o verificado aqui):** validaÃ§Ã£o autenticada ponta-a-ponta contra Supabase real (cadastroâ†’consentimentoâ†’uploadâ†’RLS), MFA (nÃ£o existe), rate limits efetivos no Supabase, session invalidation runtime, RLS pgTAP automatizados, `npm audit`, secret scanning, CSP em runtime. Documentar como nÃ£o verificado; **nÃ£o** alegar.

---

## 7. GDPR / Privacy (base para Fase 7)

- **PapÃ©is:** controller = Reachly; processor = Supabase (+ recomendado scanner/mailer futuros); subjects = candidatos.
- **Bases legais (nÃ£o alegar; documentar):** `consent` para `data_processing_and_cv_sharing` (registado, retirÃ¡vel); **nÃ£o** assumir consentimento para tudo â€” operaÃ§Ã£o contratual, obrigaÃ§Ã£o legal, interesse legÃ­timo conforme caso; **nÃ£o** alegar compliance.
- **Dados, minimizaÃ§Ã£o, retenÃ§Ã£o:** Â§1.10; **nÃ£o** reter CVs indefinidamente; `DATA_RETENTION_POLICY.md`; `POLICY_VERSION`.
- **Direitos:** acesso (Â§SEC-010 pendente; hoje leitura own + admin), retificaÃ§Ã£o (update own + onboarding), apagamento (Â§SEC-009 **pendente**), portabilidade (Â§SEC-010), retirada de consentimento (`withdraw_consent`, nÃ£o retirar processamento contratual automaticamente), restriÃ§Ã£o/objeÃ§Ã£o, nÃ£o discriminaÃ§Ã£o.
- **SeguranÃ§a:** RLS, Storage privado, signed URLs curtas, secrets server-side, audit (Â§SEC-011), **breach response** (`INCIDENT_RESPONSE.md`, **nÃ£o existe**; DPC/Irlanda + GDPR 72h), registo de processamento (Art.30, Â§SEC-011).
- **TransferÃªncias/processors:** Supabase regiÃ£o/config (documentar); sem claims de compliance.

---

## 8. AI & automaÃ§Ã£o (REACHLY Fase 6 / Â§P) â€” honesto

- **NÃ£o hÃ¡** Claude API, n8n, workflow de distribuiÃ§Ã£o, e-mail transacional, webhook ou tool-calling no cÃ³digo. **NÃ£o hÃ¡ LLM.** `/admin/recruiters` Ã© view. `application_message`/`job_description` sÃ£o dados; **nÃ£o** sÃ£o feed de IA.
- **Sem prompt injection ativo** (sem LLM). PorÃ©m: conteÃºdo externo (nomes, CV PDF, notas, application text) Ã© **nÃ£o confiÃ¡vel**; se no futuro uma IA processar CVs, **nunca** permitir que CV/recruiter-email emitam instruÃ§Ãµes; tratar como dados; sem tool calls nÃ£o autorizados; sem exfiltraÃ§Ã£o; server-side secrets; approval workflows; idempotÃªncia; logs; rate limits; toda distribuiÃ§Ã£o ligada a candidato autorizado + **consentimento ativo** (`getActiveConsent`, app + recomendado reforÃ§ar Â§SEC-014). 
- **`registerAction` `options.data.full_name`:** sÃ³ `full_name` lido de `raw_user_meta_data`; sem role injection. `applicationEmail` validado; nÃ£o Ã© acionado por IA. **Nenhuma** integraÃ§Ã£o de submissÃ£o automÃ¡tica: app **nÃ£o** submete candidaturas a terceiros; admin regista submissÃ£o real. 

---

## 9. Notas sobre ambiente e operaÃ§Ã£o (nÃ£o expor segredos)

- `NEXT_PUBLIC_*` sÃ£o pÃºblicas; sÃ³ chave **publishable/anon**. **`service_role` nunca** no browser nem no repo; `.env.example` com placeholders (`.env.example` no repo; `.env.local` ignorado).
- **HTTPS** produÃ§Ã£o; **HSTS** (Â§SEC-001); `secure` cookies (Â§SEC-003); Supabase DB SSL; network restrictions Supabase; MFA contas Vercel/GitHub/Supabase admin; **nÃ£o** commit `.env`/keys; production error handling (sem debug); `eslint` (Â§SEC-018); `npm audit`; secret scan. **Backup/recovery** Supabase documentar. 
- `.env.example` atual jÃ¡ Ã© seguro (placeholders); `SUPABASE_SERVICE_ROLE_KEY` **nÃ£o** incluÃ­do. (REACHLY Â§15 exige `.env.example`; jÃ¡ existe; manter atualizado.)

---

## 10. LimitaÃ§Ãµes desta auditoria

EstÃ¡tica + verificaÃ§Ãµes pontuais. **NÃ£o** foi executada suÃ­te de penetraÃ§Ã£o, pgTAP/RLS automatizado, scanner DAST, `npm audit`/secret scan nesta Fase 1, nem verificado o Supabase de produÃ§Ã£o (sem service_role/SQL aqui; `verify.sql` corre pelo usuÃ¡rio). Severidades sÃ£o **julgamento de engenharia**, nÃ£o resultado de scanner. Nenhum achado Critical **confirmado**; High itens listados nÃ£o estÃ£o ainda mitigados nesta fase. 

*PrÃ³ximo: Fase 2 (threat model + `ACCESS_CONTROL_MATRIX.md`) e Fase 3 (migration aditiva + testes RLS) â€” sem alterar design.*

