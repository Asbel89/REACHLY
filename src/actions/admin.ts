"use server";

import { revalidatePath } from "next/cache";

import { getActiveConsent, getCurrentUser, isAdmin } from "@/lib/auth";
import {
  canTransition,
  isApplicationStatus,
  type ApplicationStatus,
} from "@/lib/constants";
import { createTranslator, getMessages, normalizeLocale } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminApplicationSchema } from "@/lib/validations/admin";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface AdminActionResult {
  error?: string;
  success?: boolean;
  applicationId?: string;
}

async function adminContext() {
  const { t } = await getI18n();
  const user = await getCurrentUser();
  if (!user) return { error: t("errors.unauthorized"), t } as const;

  const supabase = await createClient();
  if (!(await isAdmin(supabase, user.id))) {
    return { error: t("errors.forbidden"), t } as const;
  }

  return { user, supabase, t } as const;
}

function optional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseSubmittedDate(value: string): { valid: boolean; iso: string | null } {
  const trimmed = value.trim();
  if (trimmed.length === 0) return { valid: true, iso: null };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return { valid: false, iso: null };

  const date = new Date(`${trimmed}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return { valid: false, iso: null };
  return { valid: true, iso: date.toISOString() };
}

async function notifyCandidate(
  supabase: SupabaseClient,
  input: {
    userId: string;
    locale: string;
    title: string;
    message: string;
    link: string;
  },
) {
  const { error } = await supabase.from("notifications").insert({
    user_id: input.userId,
    title: input.title,
    message: input.message,
    link: input.link,
  });
  if (error) {
    console.error("[admin] notification insert failed", error.message);
  }
}

function candidateDictionary(locale: string) {
  const dict = getMessages(normalizeLocale(locale));
  return { dict, t: createTranslator(dict) };
}

export async function createApplicationAction(
  formData: FormData,
): Promise<AdminActionResult> {
  const context = await adminContext();
  if ("error" in context) return { error: context.error };

  const { user, supabase, t } = context;

  const parsed = createAdminApplicationSchema(t).safeParse({
    candidateId: formData.get("candidateId"),
    companyName: formData.get("companyName"),
    jobPosition: formData.get("jobPosition"),
    method: formData.get("method"),
    applicationEmail: formData.get("applicationEmail") ?? "",
    description: formData.get("description") ?? "",
    message: formData.get("message") ?? "",
    resumeId: formData.get("resumeId") ?? "",
    internalNote: formData.get("internalNote") ?? "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? t("errors.generic") };
  }

  const data = parsed.data;

  const { data: candidate, error: candidateError } = await supabase
    .from("profiles")
    .select("id, full_name, profile_status, locale")
    .eq("id", data.candidateId)
    .maybeSingle();

  if (candidateError) {
    console.error("[admin] candidate lookup failed", candidateError.message);
    return { error: t("errors.dbError") };
  }
  if (!candidate) return { error: t("errors.notFound") };
  if (candidate.profile_status !== "submitted") {
    return { error: t("errors.candidateIncomplete") };
  }

  const consent = await getActiveConsent(supabase, data.candidateId);
  if (!consent) return { error: t("errors.noConsent") };

  // Plan selection first (REACHLY plans & packages). One-time package; not payment.
  const { data: subscription } = await supabase
    .from("candidate_subscriptions")
    .select("plan_id, status")
    .eq("candidate_id", data.candidateId)
    .in("status", ["awaiting_activation", "active"])
    .order("selected_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!subscription) return { error: "Candidate must select a plan first." };

  let resumeId: string | null = null;
  if (data.resumeId) {
    const { data: resume } = await supabase
      .from("resumes")
      .select("id, user_id")
      .eq("id", data.resumeId)
      .eq("user_id", data.candidateId)
      .maybeSingle();
    if (!resume) return { error: t("errors.notFound") };
    resumeId = resume.id as string;
  } else {
    const { data: currentResume } = await supabase
      .from("resumes")
      .select("id")
      .eq("user_id", data.candidateId)
      .eq("is_current", true)
      .maybeSingle();
    resumeId = (currentResume?.id as string | undefined) ?? null;
  }

  const { data: inserted, error: insertError } = await supabase
    .from("applications")
    .insert({
      user_id: data.candidateId,
      company_name: data.companyName,
      job_position: data.jobPosition,
      job_description: optional(data.description),
      application_method: data.method,
      application_email: optional(data.applicationEmail),
      application_message: optional(data.message),
      resume_id: resumeId,
      status: "pending_review",
      submitted_at: null,
      approved_at: null,
      approved_by: null,
    })
    .select("id")
    .single();

  if (insertError || !inserted) {
    console.error("[admin] application insert failed", insertError?.message);
    return { error: t("errors.dbError") };
  }

  const applicationId = inserted.id as string;
  const { dict, t: tCandidate } = candidateDictionary(candidate.locale as string);

  const { error: historyError } = await supabase.from("application_history").insert({
    application_id: applicationId,
    previous_status: null,
    new_status: "pending_review",
    description: dict.applications.historyCreated,
    created_by: user.id,
    administrator_id: user.id,
  });
  if (historyError) console.error("[admin] history insert failed", historyError.message);

  await notifyCandidate(supabase, {
    userId: data.candidateId,
    locale: candidate.locale as string,
    title: tCandidate("notifications.applicationPreparedTitle"),
    message: tCandidate("notifications.applicationPreparedMessage", {
      company: data.companyName,
      position: data.jobPosition,
    }),
    link: `/dashboard/applications/${applicationId}`,
  });

  if (data.internalNote) {
    const { error: noteError } = await supabase.from("application_notes").insert({
      application_id: applicationId,
      author_id: user.id,
      note: data.internalNote,
    });
    if (noteError) console.error("[admin] internal note insert failed", noteError.message);
  }

  // Administrative audit log.
  await supabase.rpc("admin_record_audit", {
    p_action: "create_application",
    p_entity_type: "applications",
    p_entity_id: applicationId,
    p_previous_values: null,
    p_new_values: { candidate_id: data.candidateId, status: "pending_review" },
    p_reason: null,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/applications");
  revalidatePath("/admin/candidates");
  revalidatePath("/dashboard", "layout");

  return { success: true, applicationId };
}

export async function updateApplicationStatusAction(
  formData: FormData,
): Promise<AdminActionResult> {
  const context = await adminContext();
  if ("error" in context) return { error: context.error };

  const { user, supabase, t } = context;

  const applicationId = String(formData.get("applicationId") ?? "");
  const rawStatus = String(formData.get("status") ?? "");
  const rawDescription = String(formData.get("description") ?? "");
  const rawDate = String(formData.get("submittedDate") ?? "");

  if (!applicationId) return { error: t("errors.applicationNotFound") };
  if (!isApplicationStatus(rawStatus)) return { error: t("validation.statusRequired") };

  const nextStatus: ApplicationStatus = rawStatus;
  const date = parseSubmittedDate(rawDate);
  if (!date.valid) return { error: t("validation.dateInvalid") };
  if (rawDescription.trim().length > 2000) {
    return { error: t("validation.maxLength", { max: 2000 }) };
  }

  const { data: application, error: lookupError } = await supabase
    .from("applications")
    .select("id, user_id, company_name, job_position, status, submitted_at")
    .eq("id", applicationId)
    .maybeSingle();

  if (lookupError) {
    console.error("[admin] application lookup failed", lookupError.message);
    return { error: t("errors.dbError") };
  }
  if (!application) return { error: t("errors.applicationNotFound") };

  const currentStatus = application.status as ApplicationStatus;
  if (!isApplicationStatus(currentStatus) || !canTransition(currentStatus, nextStatus)) {
    return { error: t("errors.invalidStatus") };
  }

  const needsSubmissionDate =
    nextStatus === "submitted" ||
    nextStatus === "viewed_confirmed" ||
    nextStatus === "response_received" ||
    nextStatus === "interview_scheduled";

  let submittedAt = (application.submitted_at as string | null) ?? null;

  if (needsSubmissionDate && !submittedAt) {
    if (!date.iso) return { error: t("errors.submissionRequiresDate") };
    submittedAt = date.iso;
  }

  if (currentStatus === "pending_review" || currentStatus === "approved") {
    if (!needsSubmissionDate) {
      submittedAt = null;
    }
  }

  const update: Record<string, unknown> = {
    status: nextStatus,
    submitted_at: submittedAt,
  };

  if (nextStatus === "approved") {
    update.approved_at = new Date().toISOString();
    update.approved_by = user.id;
  }

  const { data: updated, error: updateError } = await supabase
    .from("applications")
    .update(update)
    .eq("id", applicationId)
    .eq("status", currentStatus)
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error("[admin] status update failed", updateError.message);
    if (updateError.message.includes("quota_exceeded")) {
      return { error: "Application quota exceeded for this plan." };
    }
    return { error: t("errors.dbError") };
  }
  if (!updated) {
    return { error: t("errors.invalidStatus") };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("locale")
    .eq("id", application.user_id)
    .maybeSingle();

  const { dict, t: tCandidate } = candidateDictionary((profile?.locale as string) ?? "pt");

  const { error: historyError } = await supabase.from("application_history").insert({
    application_id: applicationId,
    previous_status: currentStatus,
    new_status: nextStatus,
    description: rawDescription.trim() || dict.admin.historyDescriptionFallback,
    notes: rawDescription.trim() || null,
    created_by: user.id,
    administrator_id: user.id,
  });
  if (historyError) console.error("[admin] history insert failed", historyError.message);

  // Administrative audit log (always record sensitive admin changes).
  await supabase.rpc("admin_record_audit", {
    p_action: "update_application_status",
    p_entity_type: "applications",
    p_entity_id: applicationId,
    p_previous_values: { status: currentStatus },
    p_new_values: { status: nextStatus, submitted_at: submittedAt },
    p_reason: rawDescription.trim() || null,
  });

  const title = tCandidate("notifications.statusChangedTitle", {
    company: application.company_name as string,
  });
  const message = tCandidate("notifications.statusChangedMessage", {
    position: application.job_position as string,
    previous: dict.statuses[currentStatus],
    new: dict.statuses[nextStatus],
  });

  await notifyCandidate(supabase, {
    userId: application.user_id as string,
    locale: (profile?.locale as string) ?? "pt",
    title,
    message,
    link: `/dashboard/applications/${applicationId}`,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/applications");
  revalidatePath(`/admin/applications/${applicationId}`);
  revalidatePath(`/admin/candidates/${application.user_id}`);
  revalidatePath("/dashboard", "layout");

  return { success: true };
}

export async function addApplicationNoteAction(
  formData: FormData,
): Promise<AdminActionResult> {
  const context = await adminContext();
  if ("error" in context) return { error: context.error };

  const { user, supabase, t } = context;
  const applicationId = String(formData.get("applicationId") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!applicationId) return { error: t("errors.applicationNotFound") };
  if (note.length === 0) return { error: t("validation.noteRequired") };
  if (note.length > 4000) return { error: t("validation.maxLength", { max: 4000 }) };

  const { data: application } = await supabase
    .from("applications")
    .select("id")
    .eq("id", applicationId)
    .maybeSingle();

  if (!application) return { error: t("errors.applicationNotFound") };

  const { error } = await supabase.from("application_notes").insert({
    application_id: applicationId,
    author_id: user.id,
    note,
  });

  if (error) {
    console.error("[admin] note insert failed", error.message);
    return { error: t("errors.dbError") };
  }

  await supabase.rpc("admin_record_audit", {
    p_action: "add_application_note",
    p_entity_type: "application_notes",
    p_entity_id: applicationId,
    p_previous_values: null,
    p_new_values: { note_length: note.length },
    p_reason: null,
  });

  revalidatePath(`/admin/applications/${applicationId}`);
  return { success: true };
}
