"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser, isAdmin, isSessionMfaVerified, requireAdminMfa } from "@/lib/auth";
import { SUBMITTED_STATUSES, type ApplicationStatus } from "@/lib/constants";
import { getI18n } from "@/lib/i18n/server";
import { formatOsNumber, normalizeOsNumber } from "@/lib/os";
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
  // Optional admin MFA: require AAL2 for administrative actions.
  if (requireAdminMfa() && !(await isSessionMfaVerified())) return { error: t("errors.forbidden"), t } as const;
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

/** Admin-only: mark purchased application quantity as fully sent. */
export async function adminSetApplicationsCompletedAction(formData: FormData): Promise<AdminPlanResult> {
  const ctx = await adminCtx();
  if ("error" in ctx) return { error: ctx.error };
  const { supabase, t } = ctx;

  const completed = formData.get("applicationsCompleted") === "true" || formData.get("applicationsCompleted") === "on";
  const candidateIdRaw = String(formData.get("candidateId") ?? formData.get("user_UUID") ?? "").trim();
  const osNumberRaw = String(formData.get("osNumber") ?? formData.get("os_number") ?? "").trim();

  let candidateId = candidateIdRaw;
  if (!candidateId && osNumberRaw) {
    const osNumber = normalizeOsNumber(osNumberRaw).replace(/^OS\s*#/i, "").replace(/^OS-/i, "").replace(/\D/g, "");
    const { data: profile } = await supabase.from("profiles").select("id").eq("os_number", osNumber).maybeSingle();
    candidateId = (profile as { id: string } | null)?.id ?? "";
  }
  if (!candidateId) return { error: t("errors.notFound") };

  const { data: prev } = await supabase
    .from("candidate_subscriptions")
    .select("*")
    .eq("candidate_id", candidateId)
    .in("status", ["awaiting_activation", "active", "suspended"])
    .order("selected_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!prev) return { error: "Usuário precisa selecionar um plano primeiro." };

  const update = { applications_completed: completed, updated_at: new Date().toISOString() };
  const { error } = await supabase.from("candidate_subscriptions").update(update).eq("id", (prev as { id: string }).id);
  if (error) return { error: t("errors.dbError") };

  await supabase.rpc("admin_record_audit", {
    p_action: "set_applications_completed",
    p_entity_type: "candidate_subscriptions",
    p_entity_id: (prev as { id: string }).id,
    p_previous_values: prev,
    p_new_values: update,
    p_reason: String(formData.get("reason") ?? "").trim() || `admin set applications_completed=${completed}`,
  });

  revalidatePath("/admin/profile");
  revalidatePath("/admin/plans");
  revalidatePath(`/admin/candidates/${candidateId}`);
  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/profile");
  revalidatePath("/dashboard/plan");
  return { success: true };
}

export async function adminSetApplicationsCompletedFormAction(formData: FormData): Promise<void> {
  await adminSetApplicationsCompletedAction(formData);
}

/** Admin changes package status using OS number instead of UUID. */
export async function adminSetPackageStatusByOsAction(formData: FormData): Promise<AdminPlanResult> {
  const ctx = await adminCtx();
  if ("error" in ctx) return { error: ctx.error };
  const { supabase, t } = ctx;

  const rawOs = String(formData.get("osNumber") ?? formData.get("os_number") ?? "").trim();
  const osNumber = normalizeOsNumber(rawOs).replace(/^OS\s*#/i, "").replace(/^OS-/i, "").replace(/\D/g, "");
  const status = String(formData.get("status") ?? "active");
  const paymentStatusRaw = formData.get("payment_status");
  const paymentStatus = paymentStatusRaw == null || String(paymentStatusRaw).trim() === "" ? null : String(paymentStatusRaw);
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 1000);
  const allowed = ["awaiting_activation", "active", "suspended", "cancelled", "expired"];
  const allowedPayment = ["not_required", "pending", "paid", "failed", "refunded"];

  if (!osNumber || !allowed.includes(status)) return { error: t("errors.generic") };
  if (paymentStatus !== null && !allowedPayment.includes(paymentStatus)) return { error: t("errors.generic") };

  // Find user by OS, not by user UUID.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .eq("os_number", osNumber)
    .maybeSingle();
  if (profileError || !profile) return { error: t("errors.notFound") };

  const candidateId = (profile as { id: string }).id;

  const { data: prev, error: prevError } = await supabase
    .from("candidate_subscriptions")
    .select("*")
    .eq("candidate_id", candidateId)
    .order("selected_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (prevError) return { error: t("errors.dbError") };
  if (!prev) return { error: "Usuário precisa selecionar um plano primeiro." };

  const update: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  };
  if (paymentStatus !== null) update.payment_status = paymentStatus;

  const { error } = await supabase
    .from("candidate_subscriptions")
    .update(update)
    .eq("id", (prev as { id: string }).id);
  if (error) return { error: t("errors.dbError") };

  // Admin can also make profile active; not required to find by UUID.
  await supabase
    .from("profiles")
    .update({ profile_status: "submitted", updated_at: new Date().toISOString() })
    .eq("id", candidateId);

  await supabase.rpc("admin_record_audit", {
    p_action: "set_package_status_by_os",
    p_entity_type: "candidate_subscriptions",
    p_entity_id: (prev as { id: string }).id,
    p_previous_values: prev,
    p_new_values: { ...update, os_number: osNumber, candidate_id: candidateId },
    p_reason: reason || `admin set ${status} by OS`,
  });

  revalidatePath("/admin/plans");
  revalidatePath("/admin/profile");
  revalidatePath("/admin/updates");
  revalidatePath("/dashboard", "layout");
  return { success: true };
}

/** Admin sends ONLY the custom message. No automatic overview fields. */
export async function adminSendMessageAction(formData: FormData): Promise<AdminPlanResult> {
  const ctx = await adminCtx();
  if ("error" in ctx) return { error: ctx.error };
  const { supabase, t } = ctx;

  const candidateIdRaw = String(formData.get("candidateId") ?? formData.get("user_UUID") ?? "").trim();
  const osNumberRaw = String(formData.get("osNumber") ?? formData.get("os_number") ?? "").trim();
  const message = String(formData.get("customMessage") ?? formData.get("message") ?? "").trim().slice(0, 4000);
  const title = String(formData.get("title") ?? "Mensagem do admin").trim().slice(0, 200) || "Mensagem do admin";

  if (!message) return { error: t("errors.generic") };

  let candidateId = candidateIdRaw;
  if (!candidateId && osNumberRaw) {
    const osNumber = normalizeOsNumber(osNumberRaw).replace(/^OS\s*#/i, "").replace(/^OS-/i, "").replace(/\D/g, "");
    const { data: profile } = await supabase.from("profiles").select("id").eq("os_number", osNumber).maybeSingle();
    candidateId = (profile as { id: string } | null)?.id ?? "";
  }
  if (!candidateId) return { error: t("errors.notFound") };

  const { error } = await supabase.from("notifications").insert({
    user_id: candidateId,
    title,
    message, // ONLY admin message; no OS/plan/quota/CV overview.
    link: "/dashboard",
  });
  if (error) return { error: t("errors.dbError") };

  await supabase.rpc("admin_record_audit", {
    p_action: "send_user_message",
    p_entity_type: "notifications",
    p_entity_id: candidateId,
    p_previous_values: null,
    p_new_values: { title, message_length: message.length },
    p_reason: "admin sent custom message",
  });

  revalidatePath("/admin/updates");
  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/notifications");
  return { success: true };
}

export async function adminSendMessageFormAction(formData: FormData): Promise<void> {
  await adminSendMessageAction(formData);
}

/** Admin sends a user an in-app overview of progress, CVs and applications. */
export async function adminSendUserOverviewAction(formData: FormData): Promise<AdminPlanResult> {
  const ctx = await adminCtx();
  if ("error" in ctx) return { error: ctx.error };
  const { supabase, user, t } = ctx;

  const candidateId = String(formData.get("candidateId") ?? "").trim();
  const customMessage = String(formData.get("customMessage") ?? "").trim().slice(0, 2000);
  if (!candidateId) return { error: t("errors.notFound") };

  const [profileRes, resumesRes, applicationsRes, subRes, quotaRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, os_number, profile_status")
      .eq("id", candidateId)
      .maybeSingle(),
    supabase
      .from("resumes")
      .select("id, file_name, is_current, created_at")
      .eq("user_id", candidateId)
      .order("created_at", { ascending: false }),
    supabase
      .from("applications")
      .select("id, status, resume_id, created_at, submitted_at")
      .eq("user_id", candidateId),
    supabase
      .from("candidate_subscriptions")
      .select("plan_id, status, payment_status, selected_at")
      .eq("candidate_id", candidateId)
      .in("status", ["awaiting_activation", "active", "suspended"])
      .order("selected_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("application_quotas")
      .select("total_allowed, total_submitted, total_remaining")
      .eq("candidate_id", candidateId)
      .maybeSingle(),
  ]);

  if (profileRes.error || !profileRes.data) return { error: t("errors.dbError") };

  const profile = profileRes.data as {
    id: string;
    full_name: string;
    email: string;
    os_number: string | null;
    profile_status: string;
  };
  const resumes = (resumesRes.data ?? []) as { id: string; file_name: string; is_current: boolean; created_at: string }[];
  const applications = (applicationsRes.data ?? []) as { id: string; status: ApplicationStatus; resume_id: string | null; created_at: string; submitted_at: string | null }[];
  const sub = subRes.data as { plan_id: string; status: string; payment_status: string } | null;
  const quota = quotaRes.data as { total_allowed: number; total_submitted: number; total_remaining: number } | null;

  const submittedStatuses = new Set<string>(SUBMITTED_STATUSES);
  const submittedCount = applications.filter((a) => submittedStatuses.has(a.status)).length;
  const pendingCount = applications.filter((a) => a.status === "pending_review").length;
  const approvedCount = applications.filter((a) => a.status === "approved").length;
  const rejectedCount = applications.filter((a) => a.status === "rejected").length;
  const responseCount = applications.filter((a) => a.status === "response_received" || a.status === "interview_scheduled").length;
  const interviewCount = applications.filter((a) => a.status === "interview_scheduled").length;
  const withdrawnCount = applications.filter((a) => a.status === "withdrawn").length;

  const currentResume = resumes.find((r) => r.is_current) ?? resumes[0] ?? null;
  const plan = sub ? getPlan(sub.plan_id) : undefined;
  const totalAllowed = quota?.total_allowed ?? plan?.maxApplications ?? 0;
  const totalSubmitted = quota?.total_submitted ?? submittedCount;
  const totalRemaining = quota?.total_remaining ?? Math.max(totalAllowed - totalSubmitted, 0);

  const lines = [
    `Overview REACHLY — ${profile.full_name}`,
    `${formatOsNumber(profile.os_number)}`,
    `Perfil: ${profile.profile_status}`,
    "",
    `Plano: ${plan?.name ?? "—"}`,
    `Status do plano: ${sub?.status ?? "—"}`,
    `Pagamento: ${sub?.payment_status ?? "not_required"}`,
    `Quota: ${totalSubmitted}/${totalAllowed} usadas · ${totalRemaining} restantes`,
    "",
    `Currículos (CVs): ${resumes.length} enviado(s)`,
    `CV atual: ${currentResume?.file_name ?? "—"}`,
    `Candidaturas aplicadas com currículo: ${applications.filter((a) => Boolean(a.resume_id)).length}`,
    "",
    `Candidaturas registradas: ${applications.length}`,
    `Currículos/candidaturas enviadas a empresas: ${submittedCount}`,
    `Aguardando revisão: ${pendingCount}`,
    `Aprovadas para envio: ${approvedCount}`,
    `Respostas/entrevistas: ${responseCount}`,
    `Entrevistas agendadas: ${interviewCount}`,
    `Não selecionadas: ${rejectedCount}`,
    `Retiradas: ${withdrawnCount}`,
  ];

  if (customMessage) {
    lines.push("", `Mensagem do admin: ${customMessage}`);
  }

  const message = lines.join("\n");

  const { error } = await supabase.from("notifications").insert({
    user_id: candidateId,
    title: "Overview do seu progresso — REACHLY",
    message,
    link: "/dashboard",
  });
  if (error) return { error: t("errors.dbError") };

  await supabase.rpc("admin_record_audit", {
    p_action: "send_user_overview",
    p_entity_type: "notifications",
    p_entity_id: candidateId,
    p_previous_values: null,
    p_new_values: { message_length: message.length, custom_message: customMessage || null },
    p_reason: customMessage || "admin sent progress overview",
  });

  revalidatePath("/admin/updates");
  revalidatePath("/admin/plans");
  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/notifications");
  return { success: true };
}

/** Form-action wrappers (return void for native <form action>). */
export async function adminSetCandidatePlanFormAction(formData: FormData): Promise<void> { await adminSetCandidatePlanAction(formData); }
export async function adminAdjustQuotaFormAction(formData: FormData): Promise<void> { await adminAdjustQuotaAction(formData); }
export async function adminSetPackageStatusFormAction(formData: FormData): Promise<void> { await adminSetPackageStatusAction(formData); }
export async function adminSetPackageStatusByOsFormAction(formData: FormData): Promise<void> { await adminSetPackageStatusByOsAction(formData); }
export async function adminSendUserOverviewFormAction(formData: FormData): Promise<void> { await adminSendUserOverviewAction(formData); }
