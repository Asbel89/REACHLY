"use server";

import { redirect } from "next/navigation";

import { getCurrentUser, getMyProfile } from "@/lib/auth";
import { getPlan, isPlanId } from "@/lib/plans";
import { buildWhatsAppPlanUrl, getWhatsAppNumber } from "@/lib/whatsapp";

/**
 * REACHLY -> WhatsApp handoff. Server-side only.
 *
 * The user is NOT forwarded to Stripe (or any payment processor). After picking
 * a plan, they are sent to the owner's WhatsApp with a pre-filled message
 * containing the chosen plan and their Ordem de Serviço (OS) number. No payment
 * is taken here; no `paid` status is set. The plan was already saved
 * server-side (`select_plan`).
 */
export async function createCheckoutSession(formData: FormData, planId?: string): Promise<never> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const id = planId ?? String(formData.get("planId") ?? "");
  if (!isPlanId(id)) redirect("/pricing");
  const plan = getPlan(id);
  if (!plan) redirect("/pricing");

  const whatsappNumber = getWhatsAppNumber();
  if (!whatsappNumber) redirect("/pricing/confirm");

  const profile = await getMyProfile();
  redirect(
    buildWhatsAppPlanUrl({
      number: whatsappNumber,
      plan,
      osNumber: profile?.os_number ?? null,
      userName: profile?.full_name ?? null,
      userEmail: profile?.email ?? null,
    }),
  );
}
