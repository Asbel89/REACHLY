"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { getPlan, isPlanId } from "@/lib/plans";
import { getSiteUrl } from "@/lib/supabase/config";
import { getStripe, stripeConfigured } from "@/lib/stripe";

/**
 * REACHLY -> Stripe Checkout (test mode supported). Server-side only.
 * `STRIPE_SECRET_KEY` is read only on the server; never `NEXT_PUBLIC_*`.
 * `PAYMENT_ACTIVATION_ENABLED` server-only gate. Payment status is NOT marked
 * `paid` here; only a verified Stripe webhook should set `paid`.
 * Plan was already saved server-side (`select_plan`). No simulated payments.
 */
export async function createCheckoutSession(formData: FormData, planId?: string): Promise<never> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (!stripeConfigured()) redirect("/pricing/confirm");

  const id = planId ?? String(formData.get("planId") ?? "");
  if (!isPlanId(id)) redirect("/pricing");
  const plan = getPlan(id);
  if (!plan) redirect("/pricing");

  const stripe = getStripe();
  if (!stripe) redirect("/pricing/confirm");

  const headerStore = await headers();
  const origin = headerStore.get("origin") ?? getSiteUrl();

  const session = await stripe.checkout.sessions.create({
    mode: "payment", // one-time, NOT recurring
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "eur",
          unit_amount: Math.round(plan.priceEur * 100),
          product_data: {
            name: `REACHLY ${plan.name}`,
            description: `${plan.maxJobCategories} job ${plan.maxJobCategories === 1 ? "category" : "categories"} / ${plan.maxApplications} applications. One-time package.`,
          },
        },
      },
    ],
    success_url: `${origin}/pricing/confirm?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/pricing?canceled=true`,
    customer_email: user.email ?? undefined,
    client_reference_id: user.id,
    metadata: {
      candidate_id: user.id,
      plan_id: plan.id,
      plan_name: plan.name,
      acknowledged_service_explanation: "true",
    },
  });

  // redirect to Stripe Checkout (test or live depending on key); `paid` NOT set here.
  redirect(session.url ?? `${origin}/pricing/confirm`);
}
