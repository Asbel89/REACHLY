# INCIDENT_RESPONSE.md — Reachly

> **Fase 9 (CVORA §10/§11/§16).** Procedimento de resposta a incidentes + violações de dados pessoais. Não alega compliance. Não incluir segredos reais.

## 1. Objetivos
Conter, erradicar, recuperar, aprender. Proteger candidatos. Satisfazer **GDPR** (Art. 33 notificação à autoridade em **72h** após conhecimento se risco; Art. 34 aos titulares se risco elevado) — **verificar obrigações atuais com jurista**; Irlanda: **DPC**. Não notificar sem avaliação.

## 2. Papéis (documentar nomes reais internamente; aqui placeholders)
- **Incident Commander** `<...>`; **Security Lead** `<...>`; **Privacy/Data Protection** `<DPO?>`; **Engineering**; **Legal**; **Comms**; **Supabase ops** `<...>`. Sem hardcoded secrets.

## 3. Deteção & sinais
acesso cross-tenant; RLS failures; admin anomaly; `audit_logs` (`audit_logs` append-only; sem update/delete); Supabase logs; login anomalies; privilege escalation attempt; CV exfiltration; `submitted` anomalies; secret leakage; dependency CVE; malware em CV; XSS/CSP reports; rate-limit bursts; `npm audit`. 

## 4. Severidade (ex.: SEV1-4) e triagem
SEV1 data breach/cross-tenant/admin compromise; SEV2 confirmed exposure; SEV3 attempted/limited; SEV4 informational. 

## 5. Processo (CVORA §10)
1. **Detect & triage.** 2. **Contain** (revoke sessions `signOut({scope:'global'})`, rotate secrets, revoke service_role, block, disable account/admin, pause integrations; **não destruir evidência**; preserve logs; append-only `audit_logs`). 3. **Eradicate** (patch, `npm audit`, migration, RLS fix, sanitize, reset passwords, scan; **não commit secrets**; remove malware CV). 4. **Recover** (restore backup; verify RLS; test; monitor; **não** declarar secure sem verificação). 5. **Lessons learned** + update docs + tests + `SECURITY_AUDIT.md`. 

## 6. Preservação de evidência
Capturar `audit_logs`, Supabase logs, `application_history`, timestamps, `correlation_id`, `actor_id`, target, outcome. **Nunca** armazenar/logar senhas, tokens, API keys, `service_role`, full CV/PDF contents. Acesso restrito. Cadeia de custódia. Não `git reset --hard` em evidence; não apagar logs. 

## 7. Comunicação
Internal; users; **DPC (Ireland)** 72h GDPR; data subjects Art.34; Supabase; processors; no false "secure"; honest. Templates `<...>`. 

## 8. Violação de dados pessoais (GDPR) checklist
- natureza dados; categorias titulares; nº aprox; `auth.users`+`profiles`+`professional_profiles`+`resumes`+`applications`+`consents`; CV PDF. 
- causa; `audit_logs`. 
- risco aos titulares; medidas; `Content-Disposition`; signed URLs 10min; RLS; `httpOnly`/`secure`; no service_role. 
- notificar DPC 72h; notificar titulares se elevado; registo interno. 
- **não alegar compliance**; documentar. 

## 9. Supabase specifics
Auth logs; `service_role` rotate; `auth.admin.signOut`; `deleteUser` (erasure future); Storage `resumes` remove `<uid>/*`; backup restore; `pgcrypto`. 

## 10. Após incidente
Update `SECURITY_AUDIT.md`, `SECURITY_POLICIES.md`, tests, RLS, headers, rate limits, monitoring. 

*Não incluir segredos. Não inventar. Não alegar compliance.* 
