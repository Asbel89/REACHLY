# SECURITY_ARCHITECTURE.md â€” Reachly

> **Fase 5/9 (REACHLY) â€” arquitetura de seguranÃ§a.** NÃ£o declara "seguro/compliant". Ver `SECURITY_AUDIT.md` para achados.

## 1. PrincÃ­pios
Zero Trust Â· Defense in Depth Â· Least Privilege Â· Secure by Default Â· Deny by Default Â· Privacy by Design Â· Data Minimization Â· Separation of Duties Â· Secure Session Management Â· Continuous Monitoring. OWASP ASVS 5.0 + Top10 + API Top10.

## 2. Componentes & trust boundaries
- **Browser (nÃ£o confiÃ¡vel):** React; `@supabase/ssr` `createBrowserClient` **sÃ³ Realtime**; mutaÃ§Ãµes sÃ³ Server Actions; sem `service_role`; sem `dangerouslySetInnerHTML/eval/innerHTML`; sem tokens em `localStorage`; CSP + headers; `safeRedirectPath`; output escaped.
- **Next.js server (confianÃ§a condicional):** middleware sessÃ£o; `requireUser`/`requireAdmin`; Server Actions; `server-only`; `getUser()`; Zod; sÃ³ chave **publishable**; `authenticated` JWT do user (nÃ£o service_role); erros genÃ©ricos.
- **Supabase (confianÃ§a + reforÃ§o):** Auth; Postgres RLS deny-default + grants; `SECURITY DEFINER` com `search_path`+revoke; `auth.uid()`; `is_admin()`; RPC `withdraw_*`/`record_audit_event`; Storage privado + policies; Realtime RLS. **service_role sÃ³ server-side para operaÃ§Ãµes especiais (ex.: futuro `deleteUser`, account deletion), nunca browser.**
- **External content (nÃ£o confiÃ¡vel):** nomes, e-mail, CV PDF, notes, `full_name` (`raw_user_meta_data`); validar; nÃ£o executar; `Content-Disposition: attachment`; quarantine/malware (recomendado); **sem LLM ativo** (Â§Fase6).
- **Boundary:** cliente nÃ£o prova ownership por ID; `auth.uid()` server+DB. 

## 3. Dados & classificaÃ§Ã£o
Pessoal (`full_name`,`email`,`phone`,`whatsapp`,`location`,`eircode`,`work_authorization`,`availability`,`english_level`,`locale`); profissional; **CV PDF** (mais sensÃ­vel); candidaturas; `application_notes` interno; consentimento; notificaÃ§Ãµes; `user_roles`; `audit_logs`. **Credenciais em `auth.users` (Supabase), nunca `public.*`.** `NEXT_PUBLIC_*` sÃ³ pÃºblico nÃ£o-segredo. Ver `DATA_RETENTION_POLICY.md`. 

## 4. AutenticaÃ§Ã£o & sessÃ£o (Fase 4)
Supabase Auth email/password; normalizaÃ§Ã£o `lower().trim()`; min8 (recomendado reforÃ§ar); email verification; `getUser()` server; **cookies `SameSite=Lax`, `Secure` em prod** (esta mudanÃ§a); **httpOnly** ressalva `@supabase/ssr` + Realtime (documentado SEC-003); HSTS; HTTPS; session refresh middleware; `signOut`; `signOut({scope:'others'})` apÃ³s password change/recovery (implementado); **revogaÃ§Ã£o** recomendada; reauth para sensÃ­veis (recomendado SEC-007); **MFA admin aal2 recomendado SEC-006**; rate limiting recomendado SEC-005; nÃ£o self-admin; `safeRedirectPath` + `type` allowlist + `safe origin`. `forgotPassword` genÃ©rico; login genÃ©rico; `aal2`. (Ver `SECURITY_AUDIT.md`.)

## 5. AutorizaÃ§Ã£o (Fase 2)
RBAC `anonymous/candidate/administrator`. Server + DB. `requireUser/requireAdmin/isAdmin`. RLS `auth.uid()`, `with check`, `is_admin()`, deny-default, sem DELETE, `user_roles` nÃ£o escrevÃ­vel. `ACCESS_CONTROL_MATRIX.md`. `application_notes` admin. `submitted` sÃ³ admin + `submitted_at` + `canTransition` + `.eq('status',current)` + constraint. `withdraw_*` prÃ³prio + `for update`. Recomendado coluna-level + triggers SEC-014. 

## 6. Base de dados (Fase 3)
`0001_init.sql` schema+RLS+grants+RPC+trigger+bucket+realtime. `0002_security_hardening.sql` **aditiva**: `audit_logs` append-only + `record_audit_event`. `pgcrypto`. `set_updated_at`. `set search_path=public`. `revoke`. Ãndices. **NÃ£o destrutivo; nÃ£o aplicado neste ambiente; recomendado pgTAP RLS staging + aplicar via CLI/Editor.** `supabase/verify.sql`. `mailer_autoconfirm=false`. (Ver audit Â§SEC-014 pendente.) 

## 7. Storage (Fase 3)
Bucket `resumes` privado, 5MB, `application/pdf`. per-user `auth.uid()/<uuid>.pdf`. `upsert:false`. `contentType`. 4 policies. Signed URL 10min **`download:true`** (implementado). sem public. (malware quarantine recomendado SEC-012.) **nÃ£o** renomear para `candidate-cvs` sem migration/authorization. 

## 8. API & Server Actions (Fase 5)
Uma rota `/api/resumes/[id]`. Server Actions `use server`. Authn+authz+Zod+size+errors+methods+safe. **Rate limiting recomendado SEC-005.** CORS restritivo. CSRF Next + SameSite + secure. **CSP+headers** (`next.config.ts` `headers()`). `bodySizeLimit 6mb`. `npm audit`. 

### Security headers (implementado em `next.config.ts`)
`Content-Security-Policy` (default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; script-src 'self' 'unsafe-inline' (+dev 'unsafe-eval'); style-src; img-src; font-src; connect-src self + Supabase + wss; media/worker/manifest; `upgrade-insecure-requests`); `Strict-Transport-Security`; `X-Content-Type-Options:nosniff`; `X-Frame-Options:DENY`; `Referrer-Policy:strict-origin-when-cross-origin`; `Permissions-Policy`; `Cross-Origin-Opener-Policy`; `Cross-Origin-Resource-Policy`. **Recomendado tighten:** CSP nonce + `strict-dynamic`, report-only testing, `eslint` (Â§SEC-018). **NÃ£o runtime-verificado neste env.** 

## 9. Frontend (Fase 5)
React escaping; sem unsafe HTML; sem tokens locais; `safeRedirectPath`; `notification.link` sanitizado; `rel`/internal; CSP. 

## 10. IA & automaÃ§Ã£o (Fase 6)
**Sem Claude/n8n/LLM/webhook/email custom.** Sem prompt injection ativo. Se adicionado: external content como dados; sem instruÃ§Ãµes de CV/recruiter; sem tool calls nÃ£o autorizados; sem exfiltraÃ§Ã£o; secrets server; approval; idempotÃªncia; logs; rate limits; **distribuiÃ§Ã£o sÃ³ com `getActiveConsent` + candidato autorizado**; nÃ£o mark `submitted` sem evidÃªncia real. 

## 11. GDPR (Fase 7)
Privacy by design; bases legais documentadas (nÃ£o claim compliance); consent `data_processing_and_cv_sharing` + `policy_version` + `withdrawn_at` + `withdraw_consent`; nÃ£o claim consentimento p/ tudo; minimizaÃ§Ã£o; acesso/retificaÃ§Ã£o; portabilidade (recomendado); erasure (recomendado service_role + Storage cleanup SEC-009); **nÃ£o reter CVs indefinidamente**; `DATA_RETENTION_POLICY.md`; breach `INCIDENT_RESPONSE.md`; Art.30 (`audit_logs`); processors. 

## 12. Auditoria & monitoramento (Fase 9 + Â§11)
`audit_logs` append-only (migration 0002); eventos; `correlation_id`; **sem secrets/tokens/full docs**; `application_history`; `console.error`; recomendado wiring + alerts + Supabase logs. 

## 13. Rate limiting & abuso (Fase 5)
**NÃ£o implementado app-layer.** Recomendado SEC-005. 

## 14. Deploy & operaÃ§Ãµes (Fase 9)
HTTPS; HSTS; secure env; **nÃ£o commit `.env`/keys**; `.env.example` placeholders; **service_role server-only/secret**; Supabase DB SSL + network + MFA admin; production errors; no debug; `npm audit`/secret scan; backup/recovery; incident response; safe build. **Release gate `SECURITY_AUDIT.md Â§5`. NÃ£o alegar.** 

## 15. Gaps conhecidos
Ver `SECURITY_AUDIT.md`. Principais: SEC-006 admin MFA; SEC-009 erasure; SEC-005 rate limit; SEC-007 reauth; SEC-014 coluna-level; SEC-012 malware; SEC-010 export; SEC-011 wiring; runtime verification pendente. 

