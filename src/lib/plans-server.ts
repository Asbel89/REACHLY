import "server-only";

/**
 * Server-side payment activation gate (REACHLY Fase payment / legal).
 *
 * Payment processing is DISABLED by default. It can only be enabled by setting
 * a SERVER-ONLY environment variable `PAYMENT_ACTIVATION_ENABLED=true`, which
 * must NOT be exposed via `NEXT_PUBLIC_*`. And per the legal gate, it must only
 * be enabled after qualified Irish legal advice confirms the business model is
 * lawful and any employment agency licensing / fee restrictions are satisfied.
 * Nothing here simulates successful payments.
 */
export function paymentActivationEnabled(): boolean {
  return process.env.PAYMENT_ACTIVATION_ENABLED === "true";
}
