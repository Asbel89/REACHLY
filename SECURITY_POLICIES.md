# SECURITY_POLICIES.md â€” Reachly

> **Fase 9 (REACHLY Â§15).** PolÃ­ticas + como configurar/manter. NÃ£o declara compliance. `SECURITY_AUDIT.md` / `SECURITY_ARCHITECTURE.md`. 

## 1. Password & authentication
- Supabase Auth; **nÃ£o** armazenar/logar senhas; min8 app (recomendado â‰¥12 + common-list); max72; email verification; `lower().trim()`; genÃ©rico login; genÃ©rico forgot; rate limit; `signOut`; revogar outras sessÃµes; reauth sensÃ­vel; **MFA admin**; `safeRedirectPath`. 
- **Configurar no Supabase Auth:** Site URL; Redirect URLs allowlist (`/auth/callback`, `/update-password`, ...); `mailer_autoconfirm=false`; password policy; rate limits; session timeouts; MFA (TOTP); email templates; SMTP. 

## 2. Authorization / RBAC
`user_roles` admin sÃ³ service_role/SQL; `is_admin()`; `requireAdmin`; `aal2` recomendado; RLS; `with check`; nÃ£o self-admin. 

## 3. Session & cookies
`@supabase/ssr`; `SameSite=Lax`; `Secure` prod; `httpOnly` ressalva; `path=/`; maxAge; HSTS; HTTPS; refresh; `signOut`; `reachly_locale` non-sensitive `secure`. 

## 4. CSRF / output / injection
Next origin + SameSite; no manual token; React escaping; no `dangerouslySetInnerHTML/eval/innerHTML`; CSP; Zod; no SQL injection (Supabase client); `safeRedirectPath`. 

## 5. Headers & transport
`next.config.ts headers()`. HTTPS. HSTS. production no debug. CSP recommendations. 

## 6. Database & RLS
Deny-default; grants; `SECURITY DEFINER` + search_path + revoke + authz; no service_role app; `pgTAP`. `0002`. append-only `audit_logs`. SEC-014. `supabase/verify.sql`. 

## 7. Storage / CV
private; per-user; random; PDF-only; `%PDF-`; size; no exec; `Content-Disposition`; signed short; no public; `resumes`. malware recommended; quarantine; no retain indefinitely. 

## 8. API
authn+authz+Zod+size+errors+safe methods+CORS+CSRF+rate limit (recommended); no secrets; no stack; 401/404; `/api/resumes/[id]`. 

## 9. Secrets & env
`NEXT_PUBLIC_*` public non-secret; publishable not service_role; `.gitignore`; `.env.example`; no `.env` commit; no secrets in logs/reports; `.env.local`. `SUPABASE_SERVICE_ROLE_KEY` server-only secret if ever used. 

## 10. Rate limiting & abuse
**Not app-layer currently.** recommended configurable + no DoS lockout + CAPTCHA + idempotency. 

## 11. AI & automation
no active LLM; future rules (see architecture). consent; no prompt injection; server secrets; no unauthorized tool calls; `submitted` evidence. 

## 12. GDPR / privacy
privacy by design; legal basis; consent; purpose; minimization; retention; `DATA_RETENTION_POLICY.md`; rights; breach `INCIDENT_RESPONSE.md`; no claim. 

## 13. Audit logging
`audit_logs`; no secrets; append-only; admin read; `record_audit_event`; `correlation_id`. 

## 14. Incident response & retention
`INCIDENT_RESPONSE.md`. `DATA_RETENTION_POLICY.md`. backup. 

## 15. Build & release
`typecheck`, `npm test`, `npm run build`, `npm audit`, secret scan; CSP verify; RLS verify; **release gate**; no "secure" claim. 

## 16. Como configurar/manter
- Supabase Auth/dashboard; RLS migrations; `supabase db push`; `verify.sql`; pgTAP staging. 
- `npm audit`, update pinned; `.env.example`; rotate secrets; service role restricted. 
- Re-apply `0002`. Review policies. 

*OWASP ASVS 5.0 / Top10 / API Top10.* 

