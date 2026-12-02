# SECURITY_TEST_REPORT.md â€” Reachly

> **Fase 8/9 (REACHLY).** RelatÃ³rio honesto. **NÃ£o inventar resultados. NÃ£o alegar "seguro".** NÃ£o testes destrutivos em produÃ§Ã£o. Nenhum dado real alterado.

## 1. Ambiente
Reachly Next.js 15.5.29 + React 19 + TS strict + Supabase. Node. `vitest 3.2.7`. Sem `eslint` instalado. `npm run build`. App usa sÃ³ chave publishable; sem `service_role`. `.env.local` ignorado. Supabase real **nÃ£o** acessÃ­vel aqui (sem service_role/SQL; `verify.sql` pelo usuÃ¡rio).

## 2. Resultados executados (nesta sessÃ£o)
| Check | Comando | Resultado |
|---|---|---|
| Typecheck | `npm run typecheck` | âœ… `tsc --noEmit` sem erros (apÃ³s mudanÃ§as) |
| Unit/i18n/validation | `npm test` (vitest) | âœ… **33/33** (baseline 31 + 2 novos testes de open redirect; `tests/utils.test.ts`). Arquivos: status 7, utils 8, i18n-usage 2, i18n 3, validations 13. |
| Build | `npm run build` | âœ… `Compiled successfully`, 26 pÃ¡ginas, `Skipping linting`, type checking OK. (headers `next.config.ts` aplicados.) |
| `npm audit` | `npm audit --audit-level=moderate` | âš ï¸ **6 vulnerabilities** (2 moderate, 2 high, 2 critical) â€” ver Â§4. **exit 1.** NÃ£o corrigido sem rede + breaking. |
| Runtime pontual | `node` `new URL('/\\evil.com','http://localhost')` | âœ… `http://evil.com/`; `/\n//evil.com`,`/\t//evil.com`,`///evil.com`,`\evil.com` external â†’ `safeRedirectPath` rejeita. |
| `@supabase/ssr` defaults | inspeÃ§Ã£o `dist/main/utils/constants.js` | `DEFAULT_COOKIE_OPTIONS {path,sameSite:'lax',httpOnly:false,maxAge}` sem `secure`. App agora forÃ§a `secure` prod; `httpOnly` ressalva documentada. |
| secret scan | grep `SERVICE_ROLE`/`NEXT_PUBLIC_`/`dangerouslySetInnerHTML`/`eval`/`innerHTML`/`localStorage`/`document.cookie` | âœ… sem `service_role`; sÃ³ `NEXT_PUBLIC_*` pÃºblicas; sem sinks XSS; `.env*` ignored; sÃ³ `.env.example` tracked. |

## 3. Controles verificados por inspeÃ§Ã£o (nÃ£o runtime aqui)
RLS 9/9 + grants + `SECURITY DEFINER` search_path/revoke + `auth.uid()` + `with check` + `is_admin()` + `withdraw_*` + `for update` + partial unique + `applications_submitted_at_check`; Storage privado + 4 policies + `%PDF-` + size + `.pdf`+MIME + random + per-user + `upsert:false` + signed 10min + `download:true`; Server Actions authn+authz+Zod+size+picked+errors; `safeRedirectPath` hardened + `type` allowlist + `safe origin`; CSP+headers; `secure`+`sameSite`+`signOut others`; no XSS sinks; `handle_new_user` no admin; `user_roles` not writable; `application_notes` admin-only. `supabase/verify.sql` executado pelo usuÃ¡rio (9/9 RLS, 5/5 fns, 4/4 storage, realtime, bucket). `mailer_autoconfirm=false`. **Migration `0002` aditiva nÃ£o aplicada neste ambiente.**

## 4. `npm audit` (honesto; nÃ£o corrigido aqui)
6 vulnerabilities; fix `npm audit fix --force` Ã© **breaking** + exige rede. **NÃ£o aplicado.** 
- **critical:** `tinypool <=2.1.1` (dev, vitest); `vitest 0.0.95-4.1.10` (dev; atual 3.2.7) â†’ recomendado `vitest@5` em CI. 
- **high:** `postcss <=8.5.22` (`8.5.8` pinned + next nested) â†’ atualizar `postcss@>=8.5.23` + `next`; `zod <4.6.6` (**runtime**; atual `3.25.76`) â†’ `zod@4.6.6+` exige migraÃ§Ã£o API (`z.email`, `errorMap`); mitigaÃ§Ã£o atual: caps de input/array + server validation; avaliar. 
- **moderate:** `@vitest/mocker <=4.1.11` (dev); `next` nested postcss. 
RecomendaÃ§Ã£o: `npm audit` em CI; update pinned; nÃ£o `--force` sem testar; nÃ£o weaken. 

## 5. Cobertura REACHLY Â§14
**Authentication:** unauthenticated (RLS + `getUser` + `unauthorized`); invalid session (`getUser`); expired (Supabase; nÃ£o runtime); password recovery (genÃ©rico + `safeRedirectPath` + `type` + `signOut others`; reauth recommended); admin MFA (**nÃ£o implementado** SEC-006). **Authorization:** candidate other candidate profile/CV/applications (RLS; no known sink; runtime pgTAP pendente); admin routes (`requireAdmin`; recommended aal2); privilege escalation (`user_roles` not writable; `handle_new_user` no admin); unauthorized app mods (admin-only + RPC + `canTransition` + `.eq` + constraint); IDOR (RLS + ownership + signed after check). **Uploads:** invalid ext; incorrect MIME; oversized; `%PDF-`; `Content-Disposition`; no unauthorized downloads; random per-user; no overwrite; malware recommended. **APIs:** missing auth; invalid permissions; invalid payloads; size; safe errors; unauthorized state changes; CSRF/origin; rate limit recommended. **Database:** RLS; grants; unauthorized SELECT/INSERT/UPDATE/DELETE; admin boundaries; `SECURITY DEFINER`. 

## 6. Automated tooling
Vitest âœ…. **Recomendado:** Playwright e2e; pgTAP Supabase RLS; `npm audit`; Semgrep; secret scanning; dependency scanning. **NÃ£o executado neste env** (sem staging/synthetic + Supabase + scanners + network). NÃ£o alegar. 

## 7. Not verified (honest)
Supabase production; autenticated e2e cadastroâ†’consentâ†’uploadâ†’RLS; Realtime runtime; session invalidation runtime; MFA; rate limits; pgTAP; CSP runtime; `httpOnly` runtime; `0002` applied; scanner; e2e; no destructive prod. 

## 8. Residual vulnerabilities
Ver `SECURITY_AUDIT.md`. `npm audit`. No Critical app-level confirmed; High residual: SEC-006, SEC-009, SEC-002(mitigado). Medium/Low list. 

*Build success â‰  secure.* 

