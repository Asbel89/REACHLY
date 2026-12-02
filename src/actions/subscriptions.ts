"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser, getMyProfile } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import {
  categoryLimitMessage,
  enforceCategoryLimit,
  getPlan,
  isPlanId,
} from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { buildWhatsAppPlanUrl, getWhatsAppNumber } from "@/lib/whatsapp";

export interface SubscriptionActionResult {
  error?: string;
  success?: boolean;
  planId?: string;
  selectedCategories?: string[];
}

function isAcknowledged(value: FormDataEntryValue | null): boolean {
  return value === "true" || value === "on" || value === "1";
}

/**
 * STEP 3/4 — candidate selects a one-time plan.
 * Server-side authorization + validation. NOT a payment; plan is saved as
 * `awaiting_activation`, `payment_status='not_required'`. Payment is separate
 * and disabled by default + legal gate (see plans-server / LEGAL_GATE).
 */
export async function selectPlanAction(formData: FormData): Promise<SubscriptionActionResult> {
  const { t } = await getI18n();
  const user = await getCurrentUser();
  if (!user) return { error: t("errors.unauthorized") };

  const planId = String(formData.get("planId") ?? "");
  if (!isPlanId(planId)) return { error: t("errors.generic") };

  // Require acknowledgement of the human-reviewed service explanation + legal gate.
  if (!isAcknowledged(formData.get("acknowledged"))) {
    return { error: t("errors.generic") };
  }

  const plan = getPlan(planId);
  if (!plan) return { error: t("errors.generic") };

  const supabase = await createClient();

  // Never trust client-sent plan limits. SECURITY DEFINER RPC re-reads `plans`.
  const { error } = await supabase.rpc("select_plan", {
    p_plan_id: planId,
    p_acknowledged: true,
  });

  if (error) {
    console.error("[subscriptions] select_plan failed", error.message);
    return { error: t("errors.dbError") };
  }

  revalidatePath("/pricing");
  revalidatePath("/dashboard", "layout");
  return { success: true, planId };
}

/** Form-action wrapper (returns void for native <form action>). */
export async function selectPlanFormAction(formData: FormData): Promise<void> {
  const result = await selectPlanAction(formData);
  if (result.error) redirect(`/pricing?error=${encodeURIComponent(result.error)}`);

  // On plan selection: save plan, then send the user to WhatsApp with the
  // chosen plan + Ordem de Serviço (OS) number. NOT Stripe / no payment redirect.
  const plan = getPlan(result.planId ?? "");
  const whatsappNumber = getWhatsAppNumber();
  if (whatsappNumber && plan) {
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
  // Step 4 confirmation (when WhatsApp is not configured).
  redirect("/pricing/confirm");
}

/**
 * Candidate sets desired job categories. Enforces plan limit BOTH here
 * (server) and in the DB (SECURITY DEFINER RPC + trigger). Candidates cannot
 * modify plan limits or quota.
 */
export async function setJobCategoriesAction(formData: FormData): Promise<SubscriptionActionResult> {
  const { t } = await getI18n();
  const user = await getCurrentUser();
  if (!user) return { error: t("errors.unauthorized") };

  const supabase = await createClient();

  // Resolve current plan server-side.
  const { data: sub } = await supabase
    .from("candidate_subscriptions")
    .select("plan_id, status")
    .eq("candidate_id", user.id)
    .in("status", ["awaiting_activation", "active"])
    .order("selected_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const planId = (sub?.plan_id as string | undefined) ?? "starter";
  const plan = getPlan(planId);
  const maxJobCategories = plan?.maxJobCategories ?? 1;

  const raw = [...formData.getAll("categories"), ...formData.getAll("category")].map((v) => String(v));
  const selected = enforceCategoryLimit(raw, maxJobCategories);

  if (raw.filter((v) => v.trim().length > 0).length > maxJobCategories) {
    return { error: categoryLimitMessage(maxJobCategories) };
  }

  const { error } = await supabase.rpc("set_job_categories", { p_categories: selected });
  if (error) {
    console.error("[subscriptions] set_job_categories failed", error.message);
    return { error: t("errors.dbError") };
  }

  revalidatePath("/dashboard", "layout");
  return { success: true, selectedCategories: selected };
}
