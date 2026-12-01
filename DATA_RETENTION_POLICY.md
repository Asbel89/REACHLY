# DATA_RETENTION_POLICY.md — Reachly

> **Fase 7/9 (CVORA §10).** Política de retenção/eliminação. Não alega compliance; validar com jurista + autoridade (Irlanda: DPC). Não retenção indefinida de CVs. Não alterar dados de produção sem autorização.

## 1. Princípios
Privacy by design; minimização; **não reter CVs indefinidamente**; retenção configurável por admin (sujeito a lei); eliminação segura; consentimento não substitui base legal quando aplicável; documentar base por finalidade. 

## 2. Categorias, finalidades, bases, retenção (exemplos; ajustar legalmente)
| Dados | Finalidade | Base | Retenção recomendada |
|---|---|---|---|
| `auth.users`, `profiles` identidade | conta; serviço; segurança | contrato + interesse legítimo + (onboarding) consentimento | até eliminação da conta + backup window; remover no erasure |
| `professional_profiles` | perfil; candidatura | contrato; consentimento p/ sharing | até retirada/eliminação; **não indefinido** |
| `resumes` + CV PDF | candidatura; admin revisão | **consentimento `data_processing_and_cv_sharing`** + contrato | **não indefinido**; retenção configurável; remover PDF + metadata; `resumes` `on delete cascade` + Storage `<uid>/*`; `applications.resume_id on delete set null` |
| `applications` | processar candidatura; histórico; evidência submissão | contrato; interesse legítimo; obrigação legal | período necessário + obrigação legal; **não `submitted` sem evidência**; não apagar histórico sem análise |
| `application_history` | auditoria; integridade | interesse legítimo; obrigação legal | retenção jurídica; append-only policy |
| `application_notes` interno | operação admin | interesse legítimo; contrato | até necessidade; admin-only; não expor candidato |
| `consents` | provar/retirar consentimento; `policy_version` | consentimento + obrigação legal | **reter registo de consentimento/retirada**; `withdrawn_at`; não apagar prova sem necessidade |
| `notifications` | informar | contrato; interesse legítimo | curto; `is_read`; removível |
| `user_roles` | controlo de acesso | segurança; contrato | até revogação; **não** apagar sem auditoria |
| `audit_logs` | segurança; forense; GDPR Art.30 | interesse legítimo; obrigação legal | retenção segurança; **append-only**; sem secrets; `audit_logs` admin-only |
| `reachly_locale` cookie | i18n | não essencial/contrato | 1 ano; `secure`; não sensível |
| Supabase Auth tokens/sessions | autenticação | segurança; contrato | session expiry; revogação; não app-level copy |
| `raw_user_meta_data.full_name` | profile inicial | contrato | refletido em profile; validar; remover no erasure |

## 3. Eliminação segura / direito ao apagamento (GDPR Art.17)
**Não implementado hoje como app feature (SEC-009); procedimento documentado + recomendado.** 
- Reauth (§SEC-007) + confirmação + rate limit + audit. 
- Server-only `service_role` `auth.admin.deleteUser(uid)` (nunca browser; nunca commit key) + apagar Storage `resumes/<uid>/*` + `on delete cascade` + `applications.resume_id set null` + remover dados app + não residual. 
- `consents` prova retention exception documentada. `audit_logs` retenção. 
- **Não apagar produção sem autorização.** Não declarar compliance. 

## 4. Consentimento
`data_processing_and_cv_sharing`; `POLICY_VERSION='1.0'`; `granted_at`; `withdrawn_at`; `consents_active_unique`; `withdraw_consent`; app exige ativo p/ `submitOnboarding` + `createApplicationAction`; **recomendado reforçar no DB SEC-014**; retirada não implica remoção imediata de dados contratuais; documentar. 

## 5. Backups
Supabase backup/recovery; documentar janela; restore testar; eliminação refletida em backup window; secrets não em backups app; `INCIDENT_RESPONSE.md`. 

## 6. CVs
Private; no public; signed 10min; `Content-Disposition`; malware recommended; no indefinite; retention config; no execute. 

## 7. Não alegar compliance.
Validar operação + legal + processors (Supabase) + DPC. `SECURITY_AUDIT.md`. 
