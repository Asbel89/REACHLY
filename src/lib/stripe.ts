import "server-only";

import Stripe from "stripe";

import { paymentActivationEnabled } from "@/lib/plans-server";

let cached: Stripe | null = null;

/**
 * Server-side Stripe. The SECRET key is read ONLY here, never exposed to the
 * browser, never `NEXT_PUBLIC_*`, never committed. Returns null if payment is
 * not activated or no secret key is configured.
 */
export function getStripe(): Stripe | null {
  if (!paymentActivationEnabled()) return null;

  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) return null;

  if (!cached) {
    cached = new Stripe(secretKey, { typescript: true });
  }
  return cached;
}

export function stripeConfigured(): boolean {
  return paymentActivationEnabled() && Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}
