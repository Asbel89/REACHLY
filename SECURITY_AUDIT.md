# SECURITY_AUDIT.md — Reachly

> **Fase 1 do CVORA — Discovery & Security Audit.**
> Documento gerado antes de qualquer alteração de código. **Não contém segredos reais**; todos os valores sensíveis são placeholders (`<...>`).
> Produto auditado: **Reachly** (o app sobre o qual o template CVORA foi aplicado). Plataforma de candidatos a emprego na Irlanda, bilíngue PT-BR/EN.

---

## 0. Escopo, metodologia e referenciais

- **Escopo:** código-fonte completo em `REACHLY/`, configuração Next.js, migrations Supabase (`supabase/migrations/0001_init.sql`), políticas RLS, Storage, autenticação/sessão, Server Actions, a única rota de API, variáveis de ambiente, dependências e integrações externas. **Sem** testes destrutivos em produção; **sem** alteração de dados reais; **sem** expor segredos.
- **Metodologia:** inspeção estática ("atacante" + "engenheiro" + "auditor independente"), revisão de RLS/grants, revisão de `SECURITY DEFINER`, verificação de runtime pontual (ex.: comportamento de `new URL` no Node, defaults do `@supabase/ssr` instalado), revisão da suíte de testes (`vitest`). A validação ponta-a-ponto autenticada contra o Supabase real continua **pendente** (ver §6.4 / §9).
- **Referenciais:** **OWASP ASVS 5.0** (primário), **OWASP Top 10**, **OWASP API Security Top 10**. Mapeamento por achado na coluna "Referência".
- **Não-objetivos / limites honestos:** este documento **não** declara o sistema "seguro", "compliant" ou "certificado". O build passar não implica segurança. Rate limiting, MFA, auditoria persistente, remoção de dados (GDPR) e *malware scanning* são identificados como lacunas; nada foi verificado contra o ambiente Supabase de produção a partir deste terminal (sem `service_role`/SQL direto; consultas foram feitas pelo usuário no SQL Editor).
- **Nome no template:** o template chama o produto de "CVORA"; aqui o produto é **Reachly**. Conceitos do template (recruiters, administrative_logs, Claude/n8n, etc.) são tratados com honestidade no §4.6 / §8.

---

## 1. Inventário da Fase 1 (Discovery)

### 1.1 Estrutura do projeto

```
REACHLY/
├── next.config.ts                 # Next 15.5.29, serverActions.bodySizeLimit=6mb, eslint.ignoreDuringBuilds=true
├── src/
│   ├── middleware.ts              # matcher amplo; delega a lib/supabase/middleware.updateSession
│   ├── actions/                   # Server Actions ("use server")
│   │   ├── auth.ts                # register/login/forgot/updatePassword/logout
│   │   ├── onboarding.ts          # draft/submit + uploadResume
│   │   ├── settings.ts            # contact, password, consent
│   │   ├── admin.ts               # createApplication, updateStatus, addNote
│   │   ├── applications.ts        # withdraw
│   │   ├── notifications.ts       # mark read
│   │   └── locale.ts              # set locale cookie + sync profile
│   ├── app/
│   │   ├── api/resumes/[id]/route.ts   # única rota de API
│   │   ├── auth/callback/route.ts      # OAuth/OTP callback
│   │   └── ...                         # páginas (§1.2)
│   ├── lib/
│   │   ├── auth.ts                # getCurrentUser/requireUser/isAdmin/requireAdmin/getActiveConsent
│   │   ├── supabase/{config,server,client,middleware}.ts
│   │   ├── validations/{auth,onboarding,settings,admin}.ts   # Zod
│   │   ├── utils.ts               # safeRedirectPath, cn, ...
│   │   ├── constants.ts           # RESUME_BUCKET, MAX_RESUME_BYTES, POLICY_VERSION, statuses, transitions
│   │   └── i18n/...
│   └── components/...             # React; sem dangerouslySetInnerHTML/eval/localStorage de tokens
├── supabase/
│   ├── migrations/0001_init.sql   # schema + RLS + grants + RPC + bucket + trigger + realtime
│   └── verify.sql                 # relatório de verificação já executado pelo usuário
├── tests/                         # vitest (i18n, validações, etc.)
└── docs/supabase-setup.md
```

### 1.2 Páginas e rotas (frontend)

Rotas **públicas**: `/`, `/login`, `/register`, `/forgot-password`, `/update-password`, `/contact`, `/privacy`, `/terms`, `/auth/callback`.
(route group `(auth)`.)

Rotas **protegidas** (`middleware` PROTECTED_PREFIXES + verificação server-side):
- Candidato `/dashboard` (+ `/applications`, `/applications/[id]`, `/cv`, `/notifications`, `/profile`, `/settings`), `/onboarding`.
- Admin `/admin` (+ `/applications`, `/applications/[id]`, `/applications/new`, `/candidates`, `/candidates/[id]`, `/recruiters`, `/settings`).

Middleware também redireciona utilizadores autenticados para fora de `/login`, `/register`, `/forgot-password`. Layout `/dashboard` exige `profile_status==='submitted'`; `/admin` exige `requireAdmin`. **Todas** as páginas protegidas re-verificam identidade/permissão server-side; a proteção de rota no cliente/middleware **não** é a única barreira.

### 1.3 API endpoints

| Método | Rota | Auth | Notas |
|---|---|---|---|
| `GET` | `/api/resumes/[id]` | `getCurrentUser()` + RLS | Resolve `resumes` (RLS own/admin) → `storage.createSignedUrl(path, 600s)` → redirect. 401/404 consistentes. |
| `GET` | `/auth/callback` | público (consome `code`/`token_hash`) | `exchangeCodeForSession` / `verifyOtp`; `safeRedirectPath(next)`; `type` cast (sem allowlist explícita de `type`). |

**Server Actions** (`"use server"`, tratadas como endpoints): ver lista completa na Fase 1 do histórico; resumo:
`loginAction, registerAction, forgotPasswordAction, updatePasswordAction, logoutAction, saveOnboardingDraft, submitOnboarding, uploadResumeAction, updateContactAction, changePasswordAction, withdrawConsentAction, grantConsentAction, withdrawApplicationAction, createApplicationAction, updateApplicationStatusAction, addApplicationNoteAction, markNotificationReadAction, markAllNotificationsReadAction, markNotificationReadFormAction, markAllNotificationsReadFormAction, setLocaleAction`.
Todas exigem `getCurrentUser()`; as de admin exigem `isAdmin()`; entradas validadas com **Zod**; erros devolvidos como mensagens genéricas (sem stack/DB errors ao utilizador); `console.error` apenas com `error.message` server-side (sem segredos).

### 1.4 Base de dados (Supabase Postgres)

9 tabelas, **RLS ativo em 9/9**, grants explícitos, sem `recruiters` nem `administrative_logs` nativos (ver §4.6):

| Tabela | Dono | Leitura | Escrita | Notas |
|---|---|---|---|---|
| `profiles` | `id=auth.uid()` | own/admin | insert own; update own/admin | **sem restrição por coluna** (§SEC-014); `profile_status`, `email`, `locale` no mesmo row |
| `professional_profiles` | `user_id=auth.uid()` | own/admin | insert/update own/admin | |
| `resumes` | `user_id=auth.uid()` | own/admin | insert own; update own/admin | `storage_path` sem constraint de prefixo `auth.uid()` (§SEC-014); sem policy DELETE (app não usa); `is_current` partial unique |
| `applications` | `user_id=auth.uid()` | own/admin | **só admin** insert/update; candidato lê próprio | restrições `applications_submitted_at_check`; sem DELETE; retirada via RPC `withdraw_application` |
| `application_history` | via `applications.user_id` | own/admin | **só admin** insert | sem update/delete |
| `application_notes` | admin | **só admin** | **só admin** insert | notas internas nunca expostas a candidato |
| `consents` | `user_id=auth.uid()` | own/admin | insert own; retirada via RPC `withdraw_consent` | **insert próprio sem restrição** (§SEC-014); sem policy de update; `consents_active_unique` partial |
| `notifications` | `user_id=auth.uid()` | own/admin | **só admin** insert; update own/admin | update `with check` só valida `user_id`, não restringe campos (§SEC-014); `link` renderizado como `href` (§SEC-015); Realtime |
| `user_roles` | self/admin | self/admin | **nenhuma policy + sem grant** → só `service_role`/SQL | `role in ('admin')`; `unique(user_id,role)` |

**Funções `SECURITY DEFINER`** (todas com `set search_path=public`, `revoke all from public`):
- `public.is_admin()` → verifica `user_roles.role='admin'` para `auth.uid()`; `grant execute to authenticated`. (Requerido p/ evitar recursão RLS; `auth.uid()` é verificado, não input do cliente.)
- `public.handle_new_user()` (trigger em `auth.users`) → insere `profiles` `draft`; lê `raw_user_meta_data.full_name`; **não** propaga role/admin; `on conflict do nothing`. `revoke all from public`.
- `public.withdraw_application(uuid)` → exige `auth.uid()`, `where user_id=auth.uid()`, `for update`, status `pending_review|approved`, insere histórico. `grant to authenticated`.
- `public.withdraw_consent()` → exige `auth.uid()`, `where user_id=auth.uid()`. `grant to authenticated`.
- `public.set_updated_at()` (trigger BEFORE UPDATE). `set search_path=public` no `is_admin`/`handle_new_user`/RPCs; `set_updated_at` não precisa.

**Realtime:** publicação `supabase_realtime` com `applications`, `application_history`, `profiles`, `notifications`. RLS aplica-se; eventos são por-utilizador. Sem payloads cross-tenant verificados em runtime (pendente).

### 1.5 Storage (Supabase)

- Bucket **`resumes`** privado (`public=false`), `file_size_limit=5242880`, `allowed_mime_types={application/pdf}`. (O template sugere `candidate-cvs`; **mantido `resumes`** para não quebrar app/migration; não é renomeado sem autorização.)
- Caminho por utilizador `auth.uid()/<uuid-aleatório>.pdf` (`crypto.randomUUID()`); `upsert:false`; `contentType` forçado `application/pdf`.
- 4 policies em `storage.objects`: `resumes_storage_select_own_or_admin`, `..._insert_own`, `..._update_own`, `..._delete_own_or_admin`, baseadas em `(storage.foldername(name))[1]=auth.uid()::text or is_admin()`.
- Download só por **signed URL** (10 min) emitido server-side após check RLS. **Nunca** URL pública permanente. (Ver §SEC-012/§SEC-013.)

### 1.6 Autenticação & sessão (Supabase Auth)

- Email/password; `signInWithPassword`; `signUp`; `resetPasswordForEmail`; `verifyOtp`; `exchangeCodeForSession`; `updateUser`; `signOut`. Email normalizado (`toLowerCase().trim()`). `mailer_autoconfirm=false` no projeto (email verification ativa) — recomendação do template; **não** verificado neste terminal (precisa SQL/dashboard do usuário).
- `getCurrentUser()` usa `supabase.auth.getUser()` (verificação server-side do token), não `getSession`. Sessão em cookies via `@supabase/ssr`. Middleware renova sessão. (Detalhe de `httpOnly`/`secure` em §SEC-003.)
- `registerAction` **não** aceita role do formulário; `handle_new_user` insere `draft`; admin só por `user_roles` (service_role/SQL). `raw_user_meta_data.full_name` é o único campo lido de input não confiável.
- `safeRedirectPath` para `next`. **Open redirect encontrado** (§SEC-002). `logoutAction` `signOut`. `forgotPasswordAction` resposta genérica. Login genérico (`invalidCredentials`); rate-limit do Supabase reportado como `rateLimited`. (§SEC-004/§SEC-005.)

### 1.7 Autorização & RBAC

- **Papéis:** `anonymous`, `candidate`, `administrator` (admin = linha em `user_roles`). `requireUser`, `requireAdmin`, `isAdmin`, `isCurrentUserAdmin`. Admin nunca self-promovível. **Deny-by-default** em RLS. Toda verificação server-side + DB. Detalhamento em `ACCESS_CONTROL_MATRIX.md` (Fase 2/9).
- `applications` insert/update só admin; retirada só via RPC própria; `application_notes` só admin; `user_roles` só service_role.

### 1.8 Integrações externas

- **Supabase** (Auth + Postgres + Storage + Realtime). Cliente browser só para **Realtime**; mutações só em Server Actions. **Sem `service_role`** no app (só chave publishable/anon pública). 
- **Sem Claude API, n8n, e-mail transacional custom, S3, Stripe, LLM, webhooks** no código. (Template CVORA §P/§PHASE6 — ver §8.)
- **Sem formulário de contacto server-side** (`/contact` renderiza e-mail; `NEXT_PUBLIC_CONTACT_EMAIL`). **Sem newsletter.**

### 1.9 Variáveis de ambiente

| Variável | Segredo? | Exposta? | Notas |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | não | pública | URL do projeto |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **pública por design** | sim (`NEXT_PUBLIC_*`) | chave publishable; **não** `service_role`. Fallback `NEXT_PUBLIC_SUPABASE_ANON_KEY`. |
| `NEXT_PUBLIC_SITE_URL` | não | pública | para `emailRedirectTo`; `getSiteUrl` usa `Origin` header como fallback (ver §SEC-004 nota) |
| `NEXT_PUBLIC_CONTACT_EMAIL` | não | pública | e-mail de contacto |
| `SUPABASE_SERVICE_ROLE_KEY` | **não usado** | — | **nunca** expor; app não precisa. |

`.gitignore` ignora `.env`, `.env.local`, `.env.*.local`, `*.pem`; só `.env.example` tracked. **Nenhum segredo real neste repo.** `getSiteUrl` usa `NEXT_PUBLIC_SITE_URL` ou `Origin` header; recomenda-se fixar `NEXT_PUBLIC_SITE_URL` em produção e allowlist de `emailRedirectTo` no Supabase.

### 1.10 Dados sensíveis (pessoais / profissionais)

- `profiles`: `full_name`, `email`, `phone`, `whatsapp`, `location`, `eircode`, `english_level`, `work_authorization`, `availability`, `locale`, `profile_status`.
- `professional_profiles`: `experience`, `previous_positions`, `years_of_experience`, `education`, `skills`, `preferred_*`, `employment_types`.
- `resumes`: `file_name`, `storage_path`, `mime_type`, `file_size` + **PDF no Storage** (mais sensível).
- `applications`: `company_name`, `job_position`, `job_description`, `application_email`, `application_message`, `resume_id`, `status`, `submitted_at`, `approved_*`. `application_notes` (interno, admin-only). `application_history`.
- `consents`: `consent_type`, `policy_version`, `granted_at`, `withdrawn_at`. `POLICY_VERSION='1.0'`, `consent_type='data_processing_and_cv_sharing'`.
- `notifications`: `title`, `message`, `link`, `is_read`. `user_roles`.
- **Credenciais de auth** vivem em `auth.users` (Supabase), **não** em `public.*`. Passwords nunca armazenados/logados pela app. `raw_user_meta_data.full_name`.
- **work_authorization** (direito de trabalho IE) é sensível; só own/admin. **Nada público.**

---

## 2. Controles fortes já presentes (não são achados)

1. **RLS deny-by-default** em 9/9 tabelas + **grants explícitos** + `revoke` em funções; candidato só acessa próprios dados; `application_notes` admin-only; `user_roles` não escrevível por authenticated; verificado `supabase/verify.sql`.
2. **`auth.uid()`** (não ID do cliente) prova ownership; `with check` em update; `is_admin()` verifica `user_roles`.
3. **`SECURITY DEFINER` minimizado** com `set search_path=public`, `revoke all`, re-verifica `auth.uid()` e ownership; `for update`.
4. **Sem `service_role`** no app/browser; só chave publishable pública.
5. **`getUser()`** server-side; `getCurrentUser` `server-only`; middleware + layouts + actions + RLS em camadas.
6. **Server Actions** com `requireUser`/`requireAdmin`; **Zod** server-side; mass-assignment evitado (campos picked; `id`=`auth.uid()`; `email`=`user.email`; `profile_status` server; `user_id` server); UUID; enums; caps de tamanho; `applications` não escrevível por candidato; status transitions `canTransition` + `.eq('status', current)` concorrência.
7. **`safeRedirectPath`** existe (mas §SEC-002); `next` validado; `forgotPassword` genérico; login genérico; não revela conta em recuperação; `signOut`.
8. **CSRF:** Next 15 server actions + origin checking + `SameSite=lax`. (Não há token CSRF manual; ver §SEC-003 ressalva `httpOnly`.)
9. **XSS:** React escaping; **sem `dangerouslySetInnerHTML`, `eval`, `new Function`, `innerHTML`, tokens em `localStorage`/`sessionStorage`, `document.cookie`**; saída filtrada; `server-only`. `next/font`. 
10. **Uploads:** `File` check; size ≤5MB; `.pdf` + `application/pdf` + **magic `%PDF-`**; nome removido/`slice(200)`; **nome aleatório**; per-user path; `upsert:false`; bucket privado + policies; `contentType` forçado; não executa uploads; não confia em metadados PDF; signed URLs; sem path traversal (prefixo controlado pelo servidor + policy de folder). (Malware scan = §SEC-012; `Content-Disposition` = §SEC-013.)
11. **Open redirect:** `safeRedirectPath` + `url.origin` + base `origin` (mas §SEC-002).
12. **Erros:** genéricos ao utilizador; `console.error(error.message)`; sem stack/DB errors/secrets na resposta; `NextResponse` consistentes 401/404.
13. **`handle_new_user`** não permite self-admin; `email` de auth; `full_name` trimmed; fallback.
14. **Consentimento GDPR base:** `consents` com `policy_version`, `withdrawn_at`, `granted_at`, partial unique; `withdraw_consent`; app exige consentimento ativo para candidatar; `getActiveConsent`. (Robustez §SEC-014; GDPR §7.)
15. **Status de candidatura honesto:** `submitted` só quando admin regista submissão real + `submitted_at` (constraint + `canTransition` + `.eq('status',current)`); `application_history`; nunca "submitted" por candidato.
16. **Dependências:** pinned; sem `dangerouslySetInnerHTML`; `server-only`; `strict` TS. (`eslint.ignoreDuringBuilds` §SEC-018; `npm audit` §7.)

---

## 3. Achados de segurança (Findings)

Severidade: **Critical / High / Medium / Low**. Cada achado: descrição, componente, impacto, correção recomendada, verificação, referência. **Nenhum achado Critical foi confirmado.** Os itens abaixo são **não** corrigidos nesta Fase 1 (auditoria precede mudanças).

| ID | Sev. | Descrição | Componente |
|---|---|---|---|
| SEC-002 | **High** | **Open redirect** em `safeRedirectPath` (bypass com `\`). | `src/lib/utils.ts`, `src/actions/auth.ts`, `src/app/auth/callback/route.ts` |
| SEC-006 | **High** | **Sem MFA para administradores.** | `src/lib/auth.ts`, `src/app/admin/*`, Supabase Auth |
| SEC-009 | **High** | **Sem workflow seguro de eliminação de conta / erasure (GDPR).** | app + Supabase Auth + Storage |
| SEC-003 | Medium | **Cookies de sessão `httpOnly:false` + sem `secure`.** | `@supabase/ssr`, `src/lib/supabase/{server,middleware,client}.ts`, `src/actions/locale.ts` |
| SEC-001 | Medium | **Sem security headers / CSP** em `next.config.ts`. | `next.config.ts`, respostas HTTP |
| SEC-004 | Medium | **Enumeração de conta no registo** (`auth.emailInUse`). | `src/actions/auth.ts` |
| SEC-005 | Medium | **Sem rate limiting / bot protection** ao nível da app. | auth + server actions + `/api/resumes/[id]` + upload |
| SEC-007 | Medium | **Sem reauthentication para operações sensíveis** (`changePassword` sem senha atual; admin sem reauth). | `src/actions/settings.ts`, `src/actions/admin.ts`, `updatePasswordAction` |
| SEC-008 | Medium | **Sem invalidação de sessões** após mudança/recuperação de password. | `src/actions/auth.ts`, `src/actions/settings.ts`, Supabase Auth |
| SEC-010 | Medium | **Sem exportação / acesso / portabilidade de dados** (GDPR Art. 15/20). | app |
| SEC-011 | Medium | **Sem audit log administrativo persistente.** | DB + `src/actions/*` + `/api/resumes/[id]` |
| SEC-012 | Medium | **Sem malware scanning / quarantine** de CVs antes de processamento admin. | `uploadResumeAction`, Storage, `/admin/*`, `/api/resumes/[id]` |
| SEC-014 | Medium | **RLS sem restrição por coluna → mass assignment / proteção de campos admin.** | `supabase/migrations/0001_init.sql` policies |
| SEC-013 | Low | **Signed URL sem `Content-Disposition: attachment`.** | `/api/resumes/[id]/route.ts` |
| SEC-015 | Low | **`notification.link` renderizado como `href` sem sanitização.** | `src/app/dashboard/notifications/page.tsx` |
| SEC-016 | Low | **Cookie `reachly_locale` sem `secure`, `httpOnly=false`.** | `src/actions/locale.ts` |
| SEC-017 | Low | **Password policy fraca (mín. 8, sem complexidade).** | `src/lib/validations/auth.ts`, Supabase Auth |
| SEC-018 | Low | **`eslint.ignoreDuringBuilds: true`.** | `next.config.ts` |
| SEC-019 | Low | **Request size limits incompletos; sem CORS explícito (default seguro); `type` em `/auth/callback` sem allowlist.** | `next.config.ts`, `src/app/auth/callback/route.ts` |

### SEC-001 — Sem security headers / CSP (Medium)
- **Descrição:** `next.config.ts` não define `headers()`. Nenhum `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`/`frame-ancestors`, `Permissions-Policy`.
- **Componente:** `next.config.ts`; respostas HTTP globais.
- **Impacto:** clickjacking; MIME sniffing; vazamento de referrer; injeção de script se um sink XSS surgir; embedding não controlado. Hoje não há XSS conhecido, mas defense-in-depth ausente.
- **Correção:** adicionar `async headers()` com CSP restritiva (e `frame-ancestors 'none'`, `X-Frame-Options: DENY`), HSTS (`max-age`, `includeSubDomains`, `preload`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`. CSP precisa permitir Supabase (`connect-src https://<project-ref>.supabase.co wss://...`, `img-src`, `font-src`, `style-src`), Next inline scripts (usar `nonce` ou `strict-dynamic`), sem `unsafe-eval` em prod. Recomendação alinhada CVORA §9/§13.
- **Verificação:** `curl -I` em rotas; testar que `<iframe>` é bloqueado; CSP report-only primeiro; testes e2e sem violações.
- **Ref:** OWASP ASVS V14.4/V14.5; Top10 A05; CVORA §9,§13.

### SEC-002 — Open redirect em `safeRedirectPath` (High)
- **Descrição:** `safeRedirectPath(value, fallback)` só verifica `typeof==='string'`, `value.startsWith('/')` e `!value.startsWith('//')`. **Não** rejeita `\`. A especificação WHATWG URL trata `\` como `/`. Verificado em runtime Node: `new URL('/\\evil.com','http://localhost').href === 'http://evil.com/'`. Em `/auth/callback`, `nextPath=safeRedirectPath(...)` e depois `NextResponse.redirect(new URL(nextPath, url.origin))`. `?next=/\evil.com` → `http://evil.com`. `loginAction` faz `redirect(nextPath)`; o `Location` resultante `/\evil.com` é normalizado pelo browser para `//evil.com`. 
- **Componente:** `src/lib/utils.ts:safeRedirectPath`; `src/actions/auth.ts` (`loginAction`, `next`); `src/app/auth/callback/route.ts`.
- **Impacto:** redirect pós-autenticação para site externo controlado por atacante (phishing, roubo de credenciais na página falsa, CSRF/SSRF-style, perda de confiança). A app **não** anexa tokens a `next`, mas o redirect pós-login para terceiros é, por si, vulnerabilidade de open redirect (OWASP Unvalidated Redirects & Forwards).
- **Correção:** validação robusta — rejeitar `\`; rejeitar `//` e `/\`; construir `new URL(value, base)` e exigir `u.origin===base.origin`; retornar apenas `pathname+search+hash` interno; allowlist opcional de prefixos; `try/catch`. Aplicar em `safeRedirectPath` e reusar em `login` + `callback` + notifications (§SEC-015). 
- **Verificação:** testes unitários `safeRedirectPath('/\\evil.com')===fallback`, `('//evil.com')`, `('javascript:...')`, `('/ok?x=1')`, `('/\n//evil')`, `('https://evil.com')`; teste de integração `GET /auth/callback?next=/\evil.com&...` não redireciona para origem externa; `loginAction` com `next` malicioso.
- **Ref:** OWASP Top10 A01 (Broken Access Control) / Unvalidated Redirects & Forwards; ASVS V5.1.5/V14.1; CVORA §8.

### SEC-003 — Cookies de sessão `httpOnly:false` + sem `secure` (Medium)
- **Descrição:** `@supabase/ssr@0.12.7` `DEFAULT_COOKIE_OPTIONS = { path:'/', sameSite:'lax', httpOnly:false, maxAge:400d }` (sem `secure`). A app não sobrepõe. A sessão `sb-*-auth-token` fica em `document.cookie`, legível por JS; cookie pode ser enviado em HTTP em deploy não-TLS. `setLocaleAction` também `secure` ausente (e `httpOnly:false`, mas cookie não sensível).
- **Componente:** `node_modules/@supabase/ssr` (defaults); `src/lib/supabase/server.ts`, `src/lib/supabase/middleware.ts`, `src/lib/supabase/client.ts`; `src/actions/locale.ts`.
- **Impacto:** sem `httpOnly`, qualquer XSS (ou JS de terceiros) exfiltra o JWT de sessão → sequestro de conta; sem `secure`, exposição em transporte não criptografado; `SameSite=lax` mitiga CSRF. Hoje **sem** sink XSS conhecido e produção exige HTTPS; risco residual. Requirement CVORA §4 exige cookies seguros HTTP-only.
- **Correção:** definir `secure: process.env.NODE_ENV==='production'`; **HTTPS obrigatório** (HSTS §SEC-001); avaliar `httpOnly:true` para o cookie de sessão. **Ressalva honesta:** `@supabase/ssr` usa cookie não-`httpOnly` por design para `createBrowserClient` ler token p/ Realtime. `httpOnly:true` exige não ler token no browser e fornecer JWT p/ Realtime por outro meio (ex.: `realtime.setAuth` com token obtido server-side), ou aceitar e documentar o tradeoff. No mínimo, **`secure`** + `sameSite` + HSTS + **eliminar XSS**. `reachly_locale`: `secure:true`, manter `httpOnly:false` (não sensível). 
- **Verificação:** `Set-Cookie` mostra `Secure; SameSite=Lax` (+`HttpOnly` se aplicado); produção só HTTPS; teste que JS não consegue ler cookie (se `httpOnly`); Realtime ainda funciona.
- **Ref:** OWASP ASVS V3.4/V3.3; Top10 A02/A07; CVORA §4.1.

### SEC-004 — Enumeração de conta no registo (Medium)
- **Descrição:** `registerAction` retorna `t('auth.emailInUse')` quando Supabase indica `already registered|already exists`. Combinado com `mailer_autoconfirm=false`, permite descobrir se um e-mail tem conta. **Forgot-password** é genérico; **login** é genérico. 
- **Componente:** `src/actions/auth.ts:registerAction`.
- **Impacto:** enumeração de contas; base para phishing/credential stuffing. CVORA §B exige prevenir account enumeration.
- **Correção:** resposta uniforme ("verifique seu e-mail / se pudermos criar conta..."), não distinguir `emailInUse`; recorrer ao fluxo Supabase que envia e-mail sem revelar; manter `forgotPassword` genérico; rate limiting (§SEC-005); CAPTCHA. 
- **Verificação:** `registerAction` mesma resposta para e-mail novo vs já existente; sem timing grosseiro; teste.
- **Ref:** OWASP ASVS V2.2/V2.5; Top10 A07; CVORA §B/§C/§D.
- **Nota `getSiteUrl`:** `Origin` header usado como fallback para `emailRedirectTo`. Recomenda-se fixar `NEXT_PUBLIC_SITE_URL` em prod + allowlist de redirect no Supabase Auth. (Sem evidência de exploração; defesa em profundidade.)

### SEC-005 — Sem rate limiting / bot protection (Medium)
- **Descrição:** Nenhuma camada de rate limiting na app para `login`, `register`, `forgotPassword`, `updatePassword`, upload de CV, `changePassword`, `withdrawConsent`, server actions admin, `/api/resumes/[id]`, `setLocale`. Só se confia em Supabase Auth built-in (não configurado no repo; não verificado). Sem CAPTCHA/anti-bot. Sem `Retry-After`. `markAllNotificationsRead`/`setLocale` ilimitados.
- **Componente:** `src/actions/*`, `src/app/api/resumes/[id]/route.ts`, Supabase Auth.
- **Impacto:** brute force/credential stuffing; enumeração; spam de registo; DoS por upload repetido; abuso de signed URLs; escrita repetida.
- **Correção:** aplicar rate limiting (Supabase Auth settings + app-level; ex.: `@upstash/ratelimit`/KV; janelas por IP+email+user+action; `429` + `Retry-After`); **não** lockout que permite DoS a legítimos (CVORA §12); CAPTCHA nos pontos públicos; idempotência (§CVORA §P); documentar limites configuráveis. 
- **Verificação:** testes que N+1º pedido → `429`; limites independentes IP vs conta; sem lockout permanente; legítimos não bloqueados. 
- **Ref:** OWASP ASVS V11.1/V2.4; Top10 A04/A07; API4; CVORA §12.

### SEC-006 — Sem MFA para administradores (High)
- **Descrição:** `requireAdmin` verifica só `user_roles`; login admin = password. Sem `aal`/MFA. `/admin/*` e `createApplicationAction`/`updateApplicationStatusAction`/`addApplicationNoteAction` não exigem segundo fator nem reauth. 
- **Componente:** `src/lib/auth.ts`, `src/app/admin/layout.tsx`, `src/actions/admin.ts`, Supabase Auth.
- **Impacto:** um admin com password comprometida → acesso total a dados de candidatos + CVs + operações admin. CVORA §L/§3 exigem **MFA obrigatório para admin**. 
- **Correção:** Supabase Auth **MFA (TOTP)**; exigir `aal2` (`supabase.auth.mfa.getAuthenticatorAssuranceLevel`) em `requireAdmin` + rotas admin + actions admin; enroll/verify; sessões admin mais curtas; **reauth** para operações críticas (§SEC-007); separar duties; nunca self-promotion. Documentar; **não** alegar compliance sem verificação. 
- **Verificação:** admin sem aal2 → bloqueado; admin com TOTP → aal2; non-admin → bloqueado; testes. 
- **Ref:** OWASP ASVS V2.8; Top10 A07; API2; CVORA §3,§L.

### SEC-007 — Sem reauthentication para operações sensíveis (Medium)
- **Descrição:** `changePasswordAction` (settings) faz `updateUser({password})` numa sessão autenticada **sem verificar a senha atual**. `withdrawConsentAction`, `updateContactAction`, operações admin críticas não exigem reauth. `updatePasswordAction` (recovery) depende da sessão derivada do link de recuperação. 
- **Componente:** `src/actions/settings.ts`, `src/actions/auth.ts`, `src/actions/admin.ts`, `src/actions/applications.ts`.
- **Impacto:** com uma sessão roubada/curta deixada aberta, atacante muda senha/e-mail/retira consentimento/executa admin sem re-provar identidade. 
- **Correção:** exigir senha atual (re-auth via `signInWithPassword`) em `changePassword`; exigir reauth/recent `aal2` para retirada de consentimento, mudança de e-mail, eliminação de conta, operações admin críticas; limitar janela. 
- **Verificação:** `changePassword` sem senha atual correta falha; reauth exigido; testes. 
- **Ref:** OWASP ASVS V2.1/V4.3; Top10 A07; CVORA §4.1,§K,§L.

### SEC-008 — Sem invalidação de sessões após mudança/recuperação de password (Medium)
- **Descrição:** Após `updatePasswordAction`/`changePasswordAction`, não há `signOut({scope:'global'})`/revogação de refresh tokens nem expiração de outras sessões. Sem evidência de `auth.admin.signOut`. 
- **Componente:** `src/actions/auth.ts`, `src/actions/settings.ts`, Supabase Auth.
- **Impacto:** sessões antigas/roubadas permanecem válidas após o utilizador tentar recuperar a conta. CVORA §4 exige invalidar sessões relevantes. 
- **Correção:** revogar outras sessões após mudança/recuperação (Supabase `signOut` scope global; ou `auth.admin` server-side com service_role em server-only); documentar. 
- **Verificação:** após mudança, sessão antiga não consegue `getUser()`; testes. 
- **Ref:** OWASP ASVS V3.5; Top10 A07; CVORA §4.1.

### SEC-009 — Sem workflow seguro de eliminação de conta / erasure (High, GDPR)
- **Descrição:** Não há `deleteUser`, server action de eliminação, policy DELETE para utilizador, ou processo documentado. FK `on delete cascade` existe em `auth.users→profiles→...`, mas nada chama a eliminação de `auth.users`. Sem retenção. 
- **Componente:** app + Supabase Auth + Storage; GDPR Art. 17. 
- **Impacto:** incapacidade de cumprir direito ao apagamento; dados pessoais + CVs retidos indefinidamente; reclamações à autoridade (Ireland: DPC); falha CVORA §10/§K. 
- **Correção:** workflow seguro (reauth §SEC-007 + confirmação + rate limit §SEC-005 + audit log §SEC-011); server-only `auth.admin.deleteUser` (service_role) + apagar objetos do Storage `resumes/<uid>/*`; cascade; política de retenção documentada; verificar CVs em `applications.resume_id` (`on delete set null`); `DATA_RETENTION_POLICY.md`. **Não** apagar sem autorização. 
- **Verificação:** conta + dados + CVs removidos; cascade; sem residual; testes em staging sintético. 
- **Ref:** GDPR Art.17; OWASP ASVS V8; CVORA §10,§K.

### SEC-010 — Sem exportação / acesso / portabilidade de dados (Medium, GDPR)
- **Descrição:** Sem endpoint/action de exportação; utilizador não pode obter cópia estruturada dos seus dados + CV. Correção de dados existe (`updateContact`, onboarding); acesso por leitura existe no UI. 
- **Componente:** app. **Impacto:** GDPR Art.15/20. **Correção:** export (JSON/CSV + CV) server-side own-data; rate limit; audit. **Verificação:** export completo e correto; só próprio. **Ref:** GDPR; CVORA §10.

### SEC-011 — Sem audit log administrativo persistente (Medium)
- **Descrição:** Sem `administrative_logs`/`audit_logs`. Ações admin e eventos de segurança não registados imutávelmente; `application_history` regista só status; `console.error` não é auditoria; sem CV-download logging; sem login events; sem correlation ID. (CVORA referencia `administrative_logs`; não existe.) 
- **Componente:** DB + `src/actions/*` + `/api/resumes/[id]/route.ts`. 
- **Impacto:** sem investigação forense; não detetar escalada de privilégios; não provar `submitted`; CVORA §11. 
- **Correção:** tabela `audit_logs` append-only (sem update/delete policy/grant; insert via `SECURITY DEFINER`); event_type, actor_id, target, timestamp, outcome, `correlation_id`; registar login/fail (Supabase), admin actions, profile access by admin, **CV downloads**, application creation/status, permission changes, account deletion; **nunca** secrets/tokens/full docs; alertas. 
- **Verificação:** eventos registados; ordinários não modificam; testes. **Ref:** CVORA §11; OWASP ASVS V7; GDPR Art.30.

### SEC-012 — Sem malware scanning / quarantine de CVs (Medium)
- **Descrição:** CV PDF é validado (tipo, `%PDF-`, tamanho, privado, nome aleatório, signed URL) mas **não** verificado por malware antes de administração. CVs são entregues a admins; PDFs podem conter JS/embedded/exploração. CVORA §F exige "malware scanning or quarantine before administrative processing". 
- **Componente:** `uploadResumeAction`, Storage `resumes`, `/admin/*`, `/api/resumes/[id]`. 
- **Impacto:** admin abre CV malicioso no browser/leitor → exploração client-side; contaminação. 
- **Correção:** quarantine + scanner (ex.: ClamAV worker) antes de `is_current`/visibilidade admin; servir só `Content-Disposition: attachment` (§SEC-013); não renderizar inline; sandbox; não executar; não confiar em metadados; documentar. 
- **Verificação:** EICAR/test malicioso bloqueado; admin não vê até aprovado; download forçado. **Ref:** CVORA §F; OWASP Top10; ASVS V12.

### SEC-013 — Signed URL sem `Content-Disposition: attachment` (Low)
- **Descrição:** `createSignedUrl(path, 600)` sem `{ download:true }`. Browser pode renderizar PDF inline; qualquer JS em PDF poderia correr no contexto de origem Supabase. 
- **Componente:** `src/app/api/resumes/[id]/route.ts`. **Impacto:** residual XSS/clickjacking no PDF. 
- **Correção:** `createSignedUrl(path, 600, { download: true })` ou `{ download: fileName }`. **Verificação:** resposta com `Content-Disposition: attachment`. **Ref:** CVORA §F/§7; OWASP ASVS V12.

### SEC-014 — RLS sem restrição por coluna → mass assignment / proteção de campos admin (Medium)
- **Descrição:** RLS verifica ownership de **linha**, não **colunas**. Exemplos reais: `profiles_update_own...with check(id=auth.uid() or is_admin())` permite candidato alterar `profile_status`, `email`, `locale`, `created_at`? (created_at tem default; sem policy coluna, update permite; `set_updated_at` sobrepõe `updated_at`; `id` não pode mudar para outro por `with check`, mas pode... `id=auth.uid()`; `email` sim). `consents_insert_own` permite inserir `consent_type`/`policy_version`/`withdrawn_at` arbitrários → consentimento forjado. `notifications_update_own...with check(user_id=auth.uid()...)` permite alterar `title`/`message`/`link`/`is_read` na própria. `resumes_update_own` permite alterar `storage_path`, `file_name`, `mime_type`, `file_size`, `is_current`. **App** mitiga usando Server Actions + Zod + campos picked, mas **DB não**. CVORA §6 exige "protect administrative fields from candidate modification" + "prevent unauthorized ownership changes" + mass assignment. 
- **Componente:** `supabase/migrations/0001_init.sql` policies. **Não** há hoje caminho conhecido de escalada cross-tenant (ownership reforçado; `user_roles` não escrevível; `applications` admin-only; storage policy reforça folder + `auth.uid`), mas a defesa em profundidade no DB está incompleta. 
- **Correção:** `with check` coluna-específica; triggers `BEFORE UPDATE` que `raise` se non-admin muda campos admin (`profile_status`, `email`, `user_id`, `is_admin`, `status`...); **restringir `consents` insert** (só via server action/RPC `SECURITY DEFINER`; `withdrawn_at` null; `policy_version` allowlist; `consent_type` allowlist); `notifications` update só `is_read` para não-admin (ou só via RPC); `resumes` constraint/trigger `storage_path like (auth.uid()||'/%')`; considerar `revoke insert,update` + RPC server-only. **Não quebrar** fluxos que usam `authenticated` (app server usa JWT do user!) — ver nota. 
- **Nota honesta:** o servidor Next usa `createServerClient` com o JWT do utilizador (role `authenticated`), **não** `service_role`. Logo, um simples `revoke` quebraria a app. A correção robusta é triggers + `SECURITY DEFINER` RPC + server actions, ou rotear escritas sensíveis por `service_role` server-only. **Não aplicado nesta fase; requer migration aditiva + testes RLS (pgTAP) em staging.** 
- **Verificação:** testes RLS como candidato/admin/anon; tentativas de alterar campos admin falham; forja de consentimento falha; ownership não muda. **Ref:** OWASP Top10 A01; API3 (BOPLA); ASVS V4; CVORA §6,§8.

### SEC-015 — `notification.link` renderizado como `href` sem sanitização (Low)
- **Descrição:** `<Link href={notification.link}>`. Notifications só insert-admin (RLS) + app usa `/dashboard/...`, mas um admin comprometido pode inserir `javascript:`/`//evil`. React escapa texto, **não** sanitiza esquema de URL. 
- **Componente:** `src/app/dashboard/notifications/page.tsx`. **Impacto:** XSS/open redirect se admin malicioso. **Correção:** `safeRedirectPath`-style; permitir só caminhos internos `/...`; ou `rel="noopener"` + esquema allowlist. **Verificação:** `javascript:`/externo rejeitado. **Ref:** CVORA §8; OWASP ASVS V5.1.5.

### SEC-016 — Cookie `reachly_locale` sem `secure`, `httpOnly=false` (Low)
- **Descrição:** `setLocaleAction` `store.set(LOCALE_COOKIE, locale, {path:'/', maxAge, sameSite:'lax', httpOnly:false})`. Sem `secure`. **Componente:** `src/actions/locale.ts`. **Impacto:** baixo (não sensível); transporte inseguro. **Correção:** `secure:true` em prod; `httpOnly` opcional. **Verificação:** `Set-Cookie ... Secure`. **Ref:** OWASP ASVS V3.4.

### SEC-017 — Password policy fraca (Low)
- **Descrição:** `createRegisterSchema`/`createUpdatePasswordSchema` mín. **8**, máx. 72; sem complexidade; Supabase Auth policy não verificada. `changePassword` também mín. 8. 
- **Componente:** `src/lib/validations/auth.ts`, Supabase Auth. **Impacto:** passwords fracas → brute force. **Correção:** comprimento ≥12 + lista de passwords comuns (ex.: `haveibeenpwned` k-anonymity); `max` 72; Supabase policy; não impor regras que reduzam entropia excessivamente. **Verificação:** passwords curtas/comuns rejeitadas. **Ref:** OWASP ASVS V2.1; CVORA §3.

### SEC-018 — `eslint.ignoreDuringBuilds: true` (Low)
- **Descrição:** `next.config.ts`. Build não falha em lint. **Impacto:** issues de qualidade/segurança podem passar; não é vuln por si. **Correção:** `ignoreDuringBuilds:false` + lint em CI; `tsc --noEmit` já em `typecheck`. **Verificação:** build falha em lint; CI. **Ref:** CVORA §13.

### SEC-019 — Request size limits incompletos; CORS default; `type` sem allowlist (Low / informative)
- **Descrição:** `serverActions.bodySizeLimit='6mb'`; CV ≤5MB; caps Zod; sem limites por-rota explícitos. **CORS:** sem config → Next same-origin default (não há `Access-Control-Allow-Origin` permissivo; **não** é achado). `/auth/callback` `type` cast sem allowlist; `safeRedirectPath` cobre `next`. 
- **Impacto:** baixo. **Correção:** limites por rota; allowlist `type`; CORS explícito restritivo se alguma rota precisar. **Verificação:** payloads grandes rejeitados; CORS restrito. **Ref:** API4; CVORA §8/§13.

---

## 4. Cobertura por requisito do CVORA (honesta)

### 4.1 Fases vs estado
- **Fase 1 Discovery:** concluída (este doc). **Fase 2 Threat modeling & access-control mapping:** `ACCESS_CONTROL_MATRIX.md` + STRIDE resumido abaixo (§4.3); pendente entregável formal. **Fase 3 DB/RLS/Storage hardening:** controles já fortes; lacunas §SEC-014/§SEC-012/§SEC-013 + `audit_logs` §SEC-011; migration aditiva pendente. **Fase 4 Auth/session:** forte; lacunas §SEC-003/§SEC-004/§SEC-005/§SEC-006/§SEC-007/§SEC-008/§SEC-017. **Fase 5 Frontend/API/backend:** forte; §SEC-001/§SEC-002/§SEC-015/§SEC-018/§SEC-019. **Fase 6 AI/automation:** §8. **Fase 7 GDPR:** base §7; lacunas §SEC-009/§SEC-010/§SEC-011 + docs. **Fase 8 Tests:** testes existentes + plano §7; pgTAP/RLS pendente. **Fase 9 Docs:** `SECURITY_AUDIT.md` (este) + `SECURITY_ARCHITECTURE.md`, `SECURITY_POLICIES.md`, `INCIDENT_RESPONSE.md`, `DATA_RETENTION_POLICY.md`, `ACCESS_CONTROL_MATRIX.md`, `SECURITY_TEST_REPORT.md`, `.env.example`.

### 4.2 ASVS 5.0 — resumo por capítulo (não é checklist completo)
V1 Architecture · V2 Authentication (§SEC-004/6/7/8/17) · V3 Session (§SEC-003) · V4 Access Control (§SEC-002/14; RLS) · V5 Validation/Sanitization/Encoding (Zod; XSS-safe; §SEC-002/15/19) · V6 Cryptography (Supabase; HTTPS; §SEC-003; sem crypto custom) · V7 Errors/Logging (§SEC-011; erros genéricos) · V8 Data Protection (§SEC-009/10; RLS; privacy) · V9 Communications (HTTPS; §SEC-001/3) · V10 Malicious Code (sem eval; dependências) · V11 Business Logic (status; consent; §SEC-005/14) · V12 Files/Resources (§SEC-012/13; §1.5) · V13 API (§1.3; auth; sizes) · V14 Configuration (§SEC-001/18; env; §1.9). **Não** há verificação formal ASVS; não alegar compliance.

### 4.3 Threat model (STRIDE resumido) → ver `ACCESS_CONTROL_MATRIX.md`
- **Spoofing:** session hijack (§SEC-003), admin pwd (§SEC-006), self-admin tentativa (bloqueado `user_roles`), `handle_new_user` não copia role, forgot reset abuse (§SEC-005/8). 
- **Tampering:** mass assignment (§SEC-014), status tampering (applications admin-only + RPC + `canTransition` + `.eq` + constraint), `storage_path` (§SEC-014), `next` open redirect (§SEC-002), `notification.link` (§SEC-015). 
- **Repudiation:** sem audit log (§SEC-011), `application_history` parcial. 
- **Information disclosure:** cross-tenant (RLS; sem sink conhecido), internal notes admin-only, `getUser`, erros genéricos, não expor secrets, `email`/`work_authorization` own-only, `getMyProfile` own; `select('*')` own; `auth.emailInUse` (§SEC-004); `httpOnly` (§SEC-003). 
- **DoS:** rate limiting (§SEC-005), size limits, RLS perf, no lockout. 
- **Elevation of privilege:** `user_roles` só service_role, `is_admin`, requireAdmin + `aal2` (§SEC-006), `withdraw_*` próprio, `for update`.

### 4.4 Roles & verificação
`anonymous` / `candidate` / `administrator`. Toda permissão server + DB. (matriz detalhada `ACCESS_CONTROL_MATRIX.md`.)

### 4.5 `recruiters` (template) 
**Não existe** tabela `recruiters`. `/admin/recruiters` é **view derivada** de `applications` (agrega empresa/método/candidatos; `requireAdmin` + RLS; **sem export**). Não há CRUD de recruiter secrets. CVORA §O/§6: recomenda-se, se no futuro for adicionada `recruiters`, RLS admin-only + audit + sem export + sem secrets em campos claros. **Não há contato `recruiter_email` acionável por IA** (§8). 

### 4.6 `administrative_logs` (template) 
**Não existe.** `application_history` ≠ audit. Recomendado `audit_logs` §SEC-011. 

### 4.7 Verificação do Supabase (já feita pelo usuário; não re-executada aqui)
`supabase/verify.sql` executado: **9/9** tabelas, RLS **9/9**, **5/5** funções, trigger `on_auth_user_created`, bucket `resumes` privado 5MB `application/pdf`, **4/4** `resumes_storage_*`, Realtime 4 tabelas. `mailer_autoconfirm=false`. (Recomenda-se re-rodar + pgTAP RLS em staging.)

---

## 5. Severidade, ordem de correção e release gate

**Critical:** nenhum confirmado. **High:** SEC-002 (open redirect), SEC-006 (admin MFA), SEC-009 (erasure). **Medium:** SEC-001,003,004,005,007,008,010,011,012,014. **Low:** SEC-013,015,016,017,018,019.

**Ordem recomendada (Fases seguintes):** Fase 3 (RLS coluna §SEC-014 + `audit_logs` §SEC-011 + Storage §SEC-012/13 + migration aditiva; **sem** destrutivos) → Fase 4 (§SEC-004,005,006,007,008,017; §SEC-003) → Fase 5 (§SEC-001,002,015,018,019) → Fase 6 (§8) → Fase 7 (GDPR §SEC-009/010 + docs) → Fase 8 (testes RLS/pgTAP, uploads, authz, API; `npm audit`, secret scan; `npm test`, `typecheck`, `build`) → Fase 9 (docs).

**Release gate (CVORA §16):** nenhum Critical; High resolvido ou aceite formal documentado; RLS+grants revistos; Storage privado+testado; **admin MFA**; authz em APIs; **sem segredos no bundle**; auth/authz + upload tests; `npm audit`+secret scan revistos; backup/recovery documentado; incident response; **não** alegar "seguro/compliant"; documentar o que não foi implementado/verificado. **Hoje: portão NÃO atingido** (ver lacunas). 

---

## 6. Estado de verificação nesta Fase 1

- Estado inicial preservado; **nenhuma alteração** nesta fase. `npm run typecheck`, `npm test`, `npm run build` passavam (referência); re-executar após mudanças.
- Verificações pontuais executadas nesta auditoria: `@supabase/ssr` `DEFAULT_COOKIE_OPTIONS` (httpOnly:false/sem secure); `new URL('/\\evil.com', base) → http://evil.com/`; ausência de `service_role`; ausência de `dangerouslySetInnerHTML/eval/innerHTML/localStorage/sessionStorage/document.cookie`; `.env*` gitignore; `git` limpo.
- **Pendente (não verificado aqui):** validação autenticada ponta-a-ponta contra Supabase real (cadastro→consentimento→upload→RLS), MFA (não existe), rate limits efetivos no Supabase, session invalidation runtime, RLS pgTAP automatizados, `npm audit`, secret scanning, CSP em runtime. Documentar como não verificado; **não** alegar.

---

## 7. GDPR / Privacy (base para Fase 7)

- **Papéis:** controller = Reachly; processor = Supabase (+ recomendado scanner/mailer futuros); subjects = candidatos.
- **Bases legais (não alegar; documentar):** `consent` para `data_processing_and_cv_sharing` (registado, retirável); **não** assumir consentimento para tudo — operação contratual, obrigação legal, interesse legítimo conforme caso; **não** alegar compliance.
- **Dados, minimização, retenção:** §1.10; **não** reter CVs indefinidamente; `DATA_RETENTION_POLICY.md`; `POLICY_VERSION`.
- **Direitos:** acesso (§SEC-010 pendente; hoje leitura own + admin), retificação (update own + onboarding), apagamento (§SEC-009 **pendente**), portabilidade (§SEC-010), retirada de consentimento (`withdraw_consent`, não retirar processamento contratual automaticamente), restrição/objeção, não discriminação.
- **Segurança:** RLS, Storage privado, signed URLs curtas, secrets server-side, audit (§SEC-011), **breach response** (`INCIDENT_RESPONSE.md`, **não existe**; DPC/Irlanda + GDPR 72h), registo de processamento (Art.30, §SEC-011).
- **Transferências/processors:** Supabase região/config (documentar); sem claims de compliance.

---

## 8. AI & automação (CVORA Fase 6 / §P) — honesto

- **Não há** Claude API, n8n, workflow de distribuição, e-mail transacional, webhook ou tool-calling no código. **Não há LLM.** `/admin/recruiters` é view. `application_message`/`job_description` são dados; **não** são feed de IA.
- **Sem prompt injection ativo** (sem LLM). Porém: conteúdo externo (nomes, CV PDF, notas, application text) é **não confiável**; se no futuro uma IA processar CVs, **nunca** permitir que CV/recruiter-email emitam instruções; tratar como dados; sem tool calls não autorizados; sem exfiltração; server-side secrets; approval workflows; idempotência; logs; rate limits; toda distribuição ligada a candidato autorizado + **consentimento ativo** (`getActiveConsent`, app + recomendado reforçar §SEC-014). 
- **`registerAction` `options.data.full_name`:** só `full_name` lido de `raw_user_meta_data`; sem role injection. `applicationEmail` validado; não é acionado por IA. **Nenhuma** integração de submissão automática: app **não** submete candidaturas a terceiros; admin regista submissão real. 

---

## 9. Notas sobre ambiente e operação (não expor segredos)

- `NEXT_PUBLIC_*` são públicas; só chave **publishable/anon**. **`service_role` nunca** no browser nem no repo; `.env.example` com placeholders (`.env.example` no repo; `.env.local` ignorado).
- **HTTPS** produção; **HSTS** (§SEC-001); `secure` cookies (§SEC-003); Supabase DB SSL; network restrictions Supabase; MFA contas Vercel/GitHub/Supabase admin; **não** commit `.env`/keys; production error handling (sem debug); `eslint` (§SEC-018); `npm audit`; secret scan. **Backup/recovery** Supabase documentar. 
- `.env.example` atual já é seguro (placeholders); `SUPABASE_SERVICE_ROLE_KEY` **não** incluído. (CVORA §15 exige `.env.example`; já existe; manter atualizado.)

---

## 10. Limitações desta auditoria

Estática + verificações pontuais. **Não** foi executada suíte de penetração, pgTAP/RLS automatizado, scanner DAST, `npm audit`/secret scan nesta Fase 1, nem verificado o Supabase de produção (sem service_role/SQL aqui; `verify.sql` corre pelo usuário). Severidades são **julgamento de engenharia**, não resultado de scanner. Nenhum achado Critical **confirmado**; High itens listados não estão ainda mitigados nesta fase. 

*Próximo: Fase 2 (threat model + `ACCESS_CONTROL_MATRIX.md`) e Fase 3 (migration aditiva + testes RLS) — sem alterar design.*
