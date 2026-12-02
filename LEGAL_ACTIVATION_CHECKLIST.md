# LEGAL_ACTIVATION_CHECKLIST.md — REACHLY

> **Commercial activation of the paid candidate-facing job application service is BLOCKED** until items below are satisfied. Payment is disabled by default; **no payment is simulated**; **not** activating payment. 

## Legal gate (must confirm)
1. **Qualified Irish legal advice** confirms proposed business model is **lawful**. 
2. Identify + satisfy any **employment agency licensing** requirements (Ireland). 
3. Identify + satisfy any **fee restrictions** (candidate-facing fees; employment agency fee rules). 
4. Confirm **not misleading**; no guarantees; honest copy. 
5. Confirm **consumer contract** / **terms**; `policy_version`; acknowledgement. 
6. Confirm **data protection** (GDPR; controller/processor; `consents`; lawful basis; **not** claim compliance; DPC; see `DATA_RETENTION_POLICY.md`, `INCIDENT_RESPONSE.md`, `SECURITY_AUDIT.md`). 
7. Confirm `payment_status` model; no recurring; one-time. 

## Payment activation requirements (when later approved)
- **Server-side `PAYMENT_ACTIVATION_ENABLED=true`** only after above; **not `NEXT_PUBLIC_`**; **not** default. 
- **Payment provider** integrated **server-side**; secrets server-only; webhook signature; **no simulated success**; `payment_status` only set from verified provider webhook; **no service_role frontend**. 
- **Acknowledgement** before payment (`acknowledged_service_explanation` + service + legal). 
- `payment_status`/`status` admin + audit. 

## Current status
- Payment processing **not implemented**. `payment_status='not_required'`. `status='awaiting_activation'`. **`Awaiting activation`.** `PAYMENT_ACTIVATION_ENABLED=false`. 
- **Not** commercially active. **Not** claiming legal compliance. 

## External configuration required
- Supabase: apply `0001`,`0002`,`0003`; RLS verify; `service_role` only server-only secret if used for erasure/payment; MFA admin; auth URLs. 
- `PAYMENT_ACTIVATION_ENABLED=false`. 
- (future) payment provider keys server-only; email provider; malware scanner. 
- Legal review. 

*Not legal advice.* 
