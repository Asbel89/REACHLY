"use server";

import { revalidatePath } from "next/cache";

import { getActiveConsent, getCurrentUser, isAdmin, isSessionMfaVerified, requireAdminMfa } from "@/lib/auth";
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

  // Optional admin MFA: require AAL2 for administrative actions.
  if (requireAdminMfa() && !(await isSessionMfaVerified())) {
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

function optionalProfile(value: FormDataEntryValue | null): string | null {
  if (value == null) return null;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

const PROFILE_STATUSES = new Set(["draft", "submitted"]);
const ENGLISH_LEVELS = new Set(["beginner", "elementary", "intermediate", "advanced", "fluent"]);
const WORK_AUTHORIZATIONS = new Set(["eu_citizen", "stamp_1", "stamp_1g", "stamp_2", "stamp_4", "other"]);
const AVAILABILITIES = new Set(["immediately", "within_1_week", "within_2_weeks", "other"]);
const LOCALES = new Set(["pt", "en"]);

/** Admin updates any editable field on a user's profile. */
export async function adminUpdateUserProfileAction(
  formData: FormData,
): Promise<AdminActionResult> {
  const context = await adminContext();
  if ("error" in context) return { error: context.error };

  const { user, supabase, t } = context;
  const candidateId = String(formData.get("candidateId") ?? "").trim();
  if (!candidateId) return { error: t("errors.notFound") };

  const profileStatus = String(formData.get("profile_status") ?? "draft");
  const englishLevel = optionalProfile(formData.get("english_level"));
  const workAuthorization = optionalProfile(formData.get("work_authorization"));
  const availability = optionalProfile(formData.get("availability"));
  const locale = String(formData.get("locale") ?? "pt");

  if (!PROFILE_STATUSES.has(profileStatus)) return { error: t("errors.generic") };
  if (englishLevel !== null && !ENGLISH_LEVELS.has(englishLevel)) return { error: t("errors.generic") };
  if (workAuthorization !== null && !WORK_AUTHORIZATIONS.has(workAuthorization)) return { error: t("errors.generic") };
  if (availability !== null && !AVAILABILITIES.has(availability)) return { error: t("errors.generic") };
  if (!LOCALES.has(locale)) return { error: t("errors.generic") };

  const { data: prev, error: lookupError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", candidateId)
    .maybeSingle();
  if (lookupError) return { error: t("errors.dbError") };
  if (!prev) return { error: t("errors.notFound") };

  const update = {
    full_name: String(formData.get("full_name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    phone: optionalProfile(formData.get("phone")),
    whatsapp: optionalProfile(formData.get("whatsapp")),
    location: optionalProfile(formData.get("location")),
    eircode: optionalProfile(formData.get("eircode")),
    english_level: englishLevel,
    work_authorization: workAuthorization,
    availability,
    locale,
    profile_status: profileStatus,
    updated_at: new Date().toISOString(),
  };

  if (update.full_name.length === 0) return { error: t("validation.required") };

  const { error } = await supabase.from("profiles").update(update).eq("id", candidateId);
  if (error) {
    console.error("[admin] profile update failed", error.message);
    return { error: t("errors.dbError") };
  }

  await supabase.rpc("admin_record_audit", {
    p_action: "update_user_profile",
    p_entity_type: "profiles",
    p_entity_id: candidateId,
    p_previous_values: prev,
    p_new_values: update,
    p_reason: String(formData.get("reason") ?? "").trim() || `admin ${user.id} updated profile`,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/profile");
  revalidatePath("/admin/users");
  revalidatePath("/admin/candidates");
  revalidatePath(`/admin/candidates/${candidateId}`);
  revalidatePath("/dashboard", "layout");

  return { success: true };
}

export async function adminUpdateUserProfileFormAction(formData: FormData): Promise<void> {
  await adminUpdateUserProfileAction(formData);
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
