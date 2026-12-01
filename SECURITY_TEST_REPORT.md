# SECURITY_TEST_REPORT.md — Reachly

> **Fase 8/9 (CVORA).** Relatório honesto. **Não inventar resultados. Não alegar "seguro".** Não testes destrutivos em produção. Nenhum dado real alterado.

## 1. Ambiente
Reachly Next.js 15.5.29 + React 19 + TS strict + Supabase. Node. `vitest 3.2.7`. Sem `eslint` instalado. `npm run build`. App usa só chave publishable; sem `service_role`. `.env.local` ignorado. Supabase real **não** acessível aqui (sem service_role/SQL; `verify.sql` pelo usuário).

## 2. Resultados executados (nesta sessão)
| Check | Comando | Resultado |
|---|---|---|
| Typecheck | `npm run typecheck` | ✅ `tsc --noEmit` sem erros (após mudanças) |
| Unit/i18n/validation | `npm test` (vitest) | ✅ **33/33** (baseline 31 + 2 novos testes de open redirect; `tests/utils.test.ts`). Arquivos: status 7, utils 8, i18n-usage 2, i18n 3, validations 13. |
| Build | `npm run build` | ✅ `Compiled successfully`, 26 páginas, `Skipping linting`, type checking OK. (headers `next.config.ts` aplicados.) |
| `npm audit` | `npm audit --audit-level=moderate` | ⚠️ **6 vulnerabilities** (2 moderate, 2 high, 2 critical) — ver §4. **exit 1.** Não corrigido sem rede + breaking. |
| Runtime pontual | `node` `new URL('/\\evil.com','http://localhost')` | ✅ `http://evil.com/`; `/\n//evil.com`,`/\t//evil.com`,`///evil.com`,`\evil.com` external → `safeRedirectPath` rejeita. |
| `@supabase/ssr` defaults | inspeção `dist/main/utils/constants.js` | `DEFAULT_COOKIE_OPTIONS {path,sameSite:'lax',httpOnly:false,maxAge}` sem `secure`. App agora força `secure` prod; `httpOnly` ressalva documentada. |
| secret scan | grep `SERVICE_ROLE`/`NEXT_PUBLIC_`/`dangerouslySetInnerHTML`/`eval`/`innerHTML`/`localStorage`/`document.cookie` | ✅ sem `service_role`; só `NEXT_PUBLIC_*` públicas; sem sinks XSS; `.env*` ignored; só `.env.example` tracked. |

## 3. Controles verificados por inspeção (não runtime aqui)
RLS 9/9 + grants + `SECURITY DEFINER` search_path/revoke + `auth.uid()` + `with check` + `is_admin()` + `withdraw_*` + `for update` + partial unique + `applications_submitted_at_check`; Storage privado + 4 policies + `%PDF-` + size + `.pdf`+MIME + random + per-user + `upsert:false` + signed 10min + `download:true`; Server Actions authn+authz+Zod+size+picked+errors; `safeRedirectPath` hardened + `type` allowlist + `safe origin`; CSP+headers; `secure`+`sameSite`+`signOut others`; no XSS sinks; `handle_new_user` no admin; `user_roles` not writable; `application_notes` admin-only. `supabase/verify.sql` executado pelo usuário (9/9 RLS, 5/5 fns, 4/4 storage, realtime, bucket). `mailer_autoconfirm=false`. **Migration `0002` aditiva não aplicada neste ambiente.**

## 4. `npm audit` (honesto; não corrigido aqui)
6 vulnerabilities; fix `npm audit fix --force` é **breaking** + exige rede. **Não aplicado.** 
- **critical:** `tinypool <=2.1.1` (dev, vitest); `vitest 0.0.95-4.1.10` (dev; atual 3.2.7) → recomendado `vitest@5` em CI. 
- **high:** `postcss <=8.5.22` (`8.5.8` pinned + next nested) → atualizar `postcss@>=8.5.23` + `next`; `zod <4.6.6` (**runtime**; atual `3.25.76`) → `zod@4.6.6+` exige migração API (`z.email`, `errorMap`); mitigação atual: caps de input/array + server validation; avaliar. 
- **moderate:** `@vitest/mocker <=4.1.11` (dev); `next` nested postcss. 
Recomendação: `npm audit` em CI; update pinned; não `--force` sem testar; não weaken. 

## 5. Cobertura CVORA §14
**Authentication:** unauthenticated (RLS + `getUser` + `unauthorized`); invalid session (`getUser`); expired (Supabase; não runtime); password recovery (genérico + `safeRedirectPath` + `type` + `signOut others`; reauth recommended); admin MFA (**não implementado** SEC-006). **Authorization:** candidate other candidate profile/CV/applications (RLS; no known sink; runtime pgTAP pendente); admin routes (`requireAdmin`; recommended aal2); privilege escalation (`user_roles` not writable; `handle_new_user` no admin); unauthorized app mods (admin-only + RPC + `canTransition` + `.eq` + constraint); IDOR (RLS + ownership + signed after check). **Uploads:** invalid ext; incorrect MIME; oversized; `%PDF-`; `Content-Disposition`; no unauthorized downloads; random per-user; no overwrite; malware recommended. **APIs:** missing auth; invalid permissions; invalid payloads; size; safe errors; unauthorized state changes; CSRF/origin; rate limit recommended. **Database:** RLS; grants; unauthorized SELECT/INSERT/UPDATE/DELETE; admin boundaries; `SECURITY DEFINER`. 

## 6. Automated tooling
Vitest ✅. **Recomendado:** Playwright e2e; pgTAP Supabase RLS; `npm audit`; Semgrep; secret scanning; dependency scanning. **Não executado neste env** (sem staging/synthetic + Supabase + scanners + network). Não alegar. 

## 7. Not verified (honest)
Supabase production; autenticated e2e cadastro→consent→upload→RLS; Realtime runtime; session invalidation runtime; MFA; rate limits; pgTAP; CSP runtime; `httpOnly` runtime; `0002` applied; scanner; e2e; no destructive prod. 

## 8. Residual vulnerabilities
Ver `SECURITY_AUDIT.md`. `npm audit`. No Critical app-level confirmed; High residual: SEC-006, SEC-009, SEC-002(mitigado). Medium/Low list. 

*Build success ≠ secure.* 
