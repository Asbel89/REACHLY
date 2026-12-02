# INCIDENT_RESPONSE.md â€” Reachly

> **Fase 9 (REACHLY Â§10/Â§11/Â§16).** Procedimento de resposta a incidentes + violaÃ§Ãµes de dados pessoais. NÃ£o alega compliance. NÃ£o incluir segredos reais.

## 1. Objetivos
Conter, erradicar, recuperar, aprender. Proteger candidatos. Satisfazer **GDPR** (Art. 33 notificaÃ§Ã£o Ã  autoridade em **72h** apÃ³s conhecimento se risco; Art. 34 aos titulares se risco elevado) â€” **verificar obrigaÃ§Ãµes atuais com jurista**; Irlanda: **DPC**. NÃ£o notificar sem avaliaÃ§Ã£o.

## 2. PapÃ©is (documentar nomes reais internamente; aqui placeholders)
- **Incident Commander** `<...>`; **Security Lead** `<...>`; **Privacy/Data Protection** `<DPO?>`; **Engineering**; **Legal**; **Comms**; **Supabase ops** `<...>`. Sem hardcoded secrets.

## 3. DeteÃ§Ã£o & sinais
acesso cross-tenant; RLS failures; admin anomaly; `audit_logs` (`audit_logs` append-only; sem update/delete); Supabase logs; login anomalies; privilege escalation attempt; CV exfiltration; `submitted` anomalies; secret leakage; dependency CVE; malware em CV; XSS/CSP reports; rate-limit bursts; `npm audit`. 

## 4. Severidade (ex.: SEV1-4) e triagem
SEV1 data breach/cross-tenant/admin compromise; SEV2 confirmed exposure; SEV3 attempted/limited; SEV4 informational. 

## 5. Processo (REACHLY Â§10)
1. **Detect & triage.** 2. **Contain** (revoke sessions `signOut({scope:'global'})`, rotate secrets, revoke service_role, block, disable account/admin, pause integrations; **nÃ£o destruir evidÃªncia**; preserve logs; append-only `audit_logs`). 3. **Eradicate** (patch, `npm audit`, migration, RLS fix, sanitize, reset passwords, scan; **nÃ£o commit secrets**; remove malware CV). 4. **Recover** (restore backup; verify RLS; test; monitor; **nÃ£o** declarar secure sem verificaÃ§Ã£o). 5. **Lessons learned** + update docs + tests + `SECURITY_AUDIT.md`. 

## 6. PreservaÃ§Ã£o de evidÃªncia
Capturar `audit_logs`, Supabase logs, `application_history`, timestamps, `correlation_id`, `actor_id`, target, outcome. **Nunca** armazenar/logar senhas, tokens, API keys, `service_role`, full CV/PDF contents. Acesso restrito. Cadeia de custÃ³dia. NÃ£o `git reset --hard` em evidence; nÃ£o apagar logs. 

## 7. ComunicaÃ§Ã£o
Internal; users; **DPC (Ireland)** 72h GDPR; data subjects Art.34; Supabase; processors; no false "secure"; honest. Templates `<...>`. 

## 8. ViolaÃ§Ã£o de dados pessoais (GDPR) checklist
- natureza dados; categorias titulares; nÂº aprox; `auth.users`+`profiles`+`professional_profiles`+`resumes`+`applications`+`consents`; CV PDF. 
- causa; `audit_logs`. 
- risco aos titulares; medidas; `Content-Disposition`; signed URLs 10min; RLS; `httpOnly`/`secure`; no service_role. 
- notificar DPC 72h; notificar titulares se elevado; registo interno. 
- **nÃ£o alegar compliance**; documentar. 

## 9. Supabase specifics
Auth logs; `service_role` rotate; `auth.admin.signOut`; `deleteUser` (erasure future); Storage `resumes` remove `<uid>/*`; backup restore; `pgcrypto`. 

## 10. ApÃ³s incidente
Update `SECURITY_AUDIT.md`, `SECURITY_POLICIES.md`, tests, RLS, headers, rate limits, monitoring. 

*NÃ£o incluir segredos. NÃ£o inventar. NÃ£o alegar compliance.* 

