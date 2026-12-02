"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { getPlan, isPlanId } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

export interface AdminPlanResult {
  error?: string;
  success?: boolean;
}

async function adminCtx() {
  const { t } = await getI18n();
  const user = await getCurrentUser();
  if (!user) return { error: t("errors.unauthorized"), t } as const;
  const supabase = await createClient();
  if (!(await isAdmin(supabase, user.id))) return { error: t("errors.forbidden"), t } as const;
  return { user, supabase, t } as const;
}

/** Admin assigns/changes a candidate's one-time package. Audit always recorded. */
export async function adminSetCandidatePlanAction(formData: FormData): Promise<AdminPlanResult> {
  const ctx = await adminCtx();
  if ("error" in ctx) return { error: ctx.error };
  const { supabase, user, t } = ctx;

  const candidateId = String(formData.get("candidateId") ?? "");
  const planId = String(formData.get("planId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 1000);
  if (!candidateId) return { error: t("errors.notFound") };
  if (!isPlanId(planId)) return { error: t("errors.generic") };
  const plan = getPlan(planId);
  if (!plan) return { error: t("errors.generic") };

  // previous subscription snapshot
  const { data: prevSub } = await supabase
    .from("candidate_subscriptions")
    .select("*")
    .eq("candidate_id", candidateId)
    .in("status", ["awaiting_activation", "active", "suspended"])
    .order("selected_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data: prevQuota } = await supabase.from("application_quotas").select("*").eq("candidate_id", candidateId).maybeSingle();

  // supersede prior open subscription (not destroying data)
  await supabase
    .from("candidate_subscriptions")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("candidate_id", candidateId)
    .in("status", ["awaiting_activation", "active", "suspended"]);

  const { error: subErr } = await supabase.from("candidate_subscriptions").insert({
    candidate_id: candidateId,
    plan_id: planId,
    status: "awaiting_activation",
    selected_at: new Date().toISOString(),
    payment_status: "not_required",
  });
  if (subErr) return { error: t("errors.dbError") };

  const totalSubmitted = (prevQuota?.total_submitted as number | undefined) ?? 0;
  const totalAllowed = plan.maxApplications;
  const { error: qErr } = await supabase.from("application_quotas").upsert(
    {
      candidate_id: candidateId,
      plan_id: planId,
      total_allowed: totalAllowed,
      total_submitted: Math.min(totalSubmitted, totalAllowed),
      total_remaining: Math.max(totalAllowed - Math.min(totalSubmitted, totalAllowed), 0),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "candidate_id" },
  );
  if (qErr) return { error: t("errors.dbError") };

  await supabase.rpc("admin_record_audit", {
    p_action: "set_candidate_plan",
    p_entity_type: "candidate_subscription",
    p_entity_id: candidateId,
    p_previous_values: { subscription: prevSub, quota: prevQuota },
    p_new_values: { plan_id: planId, total_allowed: totalAllowed },
    p_reason: reason || "admin assigned plan",
  });

  revalidatePath("/admin/plans");
  return { success: true };
}

/** Admin adjusts a candidate's quota. Audit ALWAYS recorded; reason required. */
export async function adminAdjustQuotaAction(formData: FormData): Promise<AdminPlanResult> {
  const ctx = await adminCtx();
  if ("error" in ctx) return { error: ctx.error };
  const { supabase, user, t } = ctx;

  const candidateId = String(formData.get("candidateId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 1000);
  const totalAllowedRaw = Number(formData.get("totalAllowed") ?? NaN);
  const totalSubmittedRaw = formData.get("totalSubmitted") != null ? Number(formData.get("totalSubmitted")) : null;
  if (!candidateId) return { error: t("errors.notFound") };
  if (!reason) return { error: t("errors.generic") }; // reason required
  if (!Number.isInteger(totalAllowedRaw) || totalAllowedRaw < 0) return { error: t("errors.generic") };
  if (totalSubmittedRaw != null && (!Number.isInteger(totalSubmittedRaw) || totalSubmittedRaw < 0)) return { error: t("errors.generic") };

  const { data: prev } = await supabase.from("application_quotas").select("*").eq("candidate_id", candidateId).maybeSingle();
  const totalSubmitted = totalSubmittedRaw ?? (prev?.total_submitted as number | undefined) ?? 0;
  const totalAllowed = totalAllowedRaw;
  const next = {
    candidate_id: candidateId,
    plan_id: (prev?.plan_id as string | undefined) ?? "starter",
    total_allowed: totalAllowed,
    total_submitted: Math.min(totalSubmitted, totalAllowed),
    total_remaining: Math.max(totalAllowed - Math.min(totalSubmitted, totalAllowed), 0),
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from("application_quotas").upsert(next, { onConflict: "candidate_id" });
  if (error) return { error: t("errors.dbError") };

  await supabase.rpc("admin_record_audit", {
    p_action: "adjust_quota",
    p_entity_type: "application_quotas",
    p_entity_id: candidateId,
    p_previous_values: prev,
    p_new_values: next,
    p_reason: reason,
  });

  revalidatePath("/admin/plans");
  return { success: true };
}

/** Admin suspends / reactivates / cancels a package. Audit recorded. */
export async function adminSetPackageStatusAction(formData: FormData): Promise<AdminPlanResult> {
  const ctx = await adminCtx();
  if ("error" in ctx) return { error: ctx.error };
  const { supabase, user, t } = ctx;

  const subscriptionId = String(formData.get("subscriptionId") ?? "");
  const status = String(formData.get("status") ?? "");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 1000);
  const allowed = ["awaiting_activation", "active", "suspended", "cancelled", "expired"];
  if (!subscriptionId || !allowed.includes(status)) return { error: t("errors.generic") };

  const { data: prev } = await supabase.from("candidate_subscriptions").select("*").eq("id", subscriptionId).maybeSingle();

  const { error } = await supabase
    .from("candidate_subscriptions")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", subscriptionId);
  if (error) return { error: t("errors.dbError") };

  await supabase.rpc("admin_record_audit", {
    p_action: "set_package_status",
    p_entity_type: "candidate_subscriptions",
    p_entity_id: subscriptionId,
    p_previous_values: prev,
    p_new_values: { status },
    p_reason: reason || "admin status change",
  });

  revalidatePath("/admin/plans");
  return { success: true };
}

/** Form-action wrappers (return void for native <form action>). */
export async function adminSetCandidatePlanFormAction(formData: FormData): Promise<void> { await adminSetCandidatePlanAction(formData); }
export async function adminAdjustQuotaFormAction(formData: FormData): Promise<void> { await adminAdjustQuotaAction(formData); }
export async function adminSetPackageStatusFormAction(formData: FormData): Promise<void> { await adminSetPackageStatusAction(formData); }
