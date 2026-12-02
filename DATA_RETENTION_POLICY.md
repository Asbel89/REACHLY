# DATA_RETENTION_POLICY.md â€” Reachly

> **Fase 7/9 (REACHLY Â§10).** PolÃ­tica de retenÃ§Ã£o/eliminaÃ§Ã£o. NÃ£o alega compliance; validar com jurista + autoridade (Irlanda: DPC). NÃ£o retenÃ§Ã£o indefinida de CVs. NÃ£o alterar dados de produÃ§Ã£o sem autorizaÃ§Ã£o.

## 1. PrincÃ­pios
Privacy by design; minimizaÃ§Ã£o; **nÃ£o reter CVs indefinidamente**; retenÃ§Ã£o configurÃ¡vel por admin (sujeito a lei); eliminaÃ§Ã£o segura; consentimento nÃ£o substitui base legal quando aplicÃ¡vel; documentar base por finalidade. 

## 2. Categorias, finalidades, bases, retenÃ§Ã£o (exemplos; ajustar legalmente)
| Dados | Finalidade | Base | RetenÃ§Ã£o recomendada |
|---|---|---|---|
| `auth.users`, `profiles` identidade | conta; serviÃ§o; seguranÃ§a | contrato + interesse legÃ­timo + (onboarding) consentimento | atÃ© eliminaÃ§Ã£o da conta + backup window; remover no erasure |
| `professional_profiles` | perfil; candidatura | contrato; consentimento p/ sharing | atÃ© retirada/eliminaÃ§Ã£o; **nÃ£o indefinido** |
| `resumes` + CV PDF | candidatura; admin revisÃ£o | **consentimento `data_processing_and_cv_sharing`** + contrato | **nÃ£o indefinido**; retenÃ§Ã£o configurÃ¡vel; remover PDF + metadata; `resumes` `on delete cascade` + Storage `<uid>/*`; `applications.resume_id on delete set null` |
| `applications` | processar candidatura; histÃ³rico; evidÃªncia submissÃ£o | contrato; interesse legÃ­timo; obrigaÃ§Ã£o legal | perÃ­odo necessÃ¡rio + obrigaÃ§Ã£o legal; **nÃ£o `submitted` sem evidÃªncia**; nÃ£o apagar histÃ³rico sem anÃ¡lise |
| `application_history` | auditoria; integridade | interesse legÃ­timo; obrigaÃ§Ã£o legal | retenÃ§Ã£o jurÃ­dica; append-only policy |
| `application_notes` interno | operaÃ§Ã£o admin | interesse legÃ­timo; contrato | atÃ© necessidade; admin-only; nÃ£o expor candidato |
| `consents` | provar/retirar consentimento; `policy_version` | consentimento + obrigaÃ§Ã£o legal | **reter registo de consentimento/retirada**; `withdrawn_at`; nÃ£o apagar prova sem necessidade |
| `notifications` | informar | contrato; interesse legÃ­timo | curto; `is_read`; removÃ­vel |
| `user_roles` | controlo de acesso | seguranÃ§a; contrato | atÃ© revogaÃ§Ã£o; **nÃ£o** apagar sem auditoria |
| `audit_logs` | seguranÃ§a; forense; GDPR Art.30 | interesse legÃ­timo; obrigaÃ§Ã£o legal | retenÃ§Ã£o seguranÃ§a; **append-only**; sem secrets; `audit_logs` admin-only |
| `reachly_locale` cookie | i18n | nÃ£o essencial/contrato | 1 ano; `secure`; nÃ£o sensÃ­vel |
| Supabase Auth tokens/sessions | autenticaÃ§Ã£o | seguranÃ§a; contrato | session expiry; revogaÃ§Ã£o; nÃ£o app-level copy |
| `raw_user_meta_data.full_name` | profile inicial | contrato | refletido em profile; validar; remover no erasure |

## 3. EliminaÃ§Ã£o segura / direito ao apagamento (GDPR Art.17)
**NÃ£o implementado hoje como app feature (SEC-009); procedimento documentado + recomendado.** 
- Reauth (Â§SEC-007) + confirmaÃ§Ã£o + rate limit + audit. 
- Server-only `service_role` `auth.admin.deleteUser(uid)` (nunca browser; nunca commit key) + apagar Storage `resumes/<uid>/*` + `on delete cascade` + `applications.resume_id set null` + remover dados app + nÃ£o residual. 
- `consents` prova retention exception documentada. `audit_logs` retenÃ§Ã£o. 
- **NÃ£o apagar produÃ§Ã£o sem autorizaÃ§Ã£o.** NÃ£o declarar compliance. 

## 4. Consentimento
`data_processing_and_cv_sharing`; `POLICY_VERSION='1.0'`; `granted_at`; `withdrawn_at`; `consents_active_unique`; `withdraw_consent`; app exige ativo p/ `submitOnboarding` + `createApplicationAction`; **recomendado reforÃ§ar no DB SEC-014**; retirada nÃ£o implica remoÃ§Ã£o imediata de dados contratuais; documentar. 

## 5. Backups
Supabase backup/recovery; documentar janela; restore testar; eliminaÃ§Ã£o refletida em backup window; secrets nÃ£o em backups app; `INCIDENT_RESPONSE.md`. 

## 6. CVs
Private; no public; signed 10min; `Content-Disposition`; malware recommended; no indefinite; retention config; no execute. 

## 7. NÃ£o alegar compliance.
Validar operaÃ§Ã£o + legal + processors (Supabase) + DPC. `SECURITY_AUDIT.md`. 

