"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser, isAdmin } from "@/lib/auth";
import {
  CONSENT_TYPE_DATA_PROCESSING,
  MAX_RESUME_BYTES,
  POLICY_VERSION,
  RESUME_BUCKET,
} from "@/lib/constants";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { stepSchema } from "@/lib/validations/onboarding";
import type { OnboardingPayload, ResumeInfo } from "@/types/onboarding";

export interface OnboardingActionResult {
  error?: string;
  success?: boolean;
  resume?: ResumeInfo;
}

async function candidateContext() {
  const { t, locale } = await getI18n();
  const user = await getCurrentUser();
  if (!user) return { error: t("errors.unauthorized"), t };
  if (!user.email) return { error: t("errors.generic"), t };

  const supabase = await createClient();
  if (await isAdmin(supabase, user.id)) {
    return { error: t("errors.forbidden"), t };
  }

  return { user, supabase, t, locale };
}

function optional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeYears(value: number | null): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 70) {
    return null;
  }
  return value;
}

function profileValues(
  payload: OnboardingPayload,
  userId: string,
  email: string,
  locale: string,
  includePreferences: boolean,
) {
  const values: Record<string, unknown> = {
    id: userId,
    full_name: payload.fullName.trim(),
    email,
    phone: optional(payload.phone),
    whatsapp: optional(payload.whatsapp),
    location: optional(payload.location),
    eircode: optional(payload.eircode),
    locale,
  };

  if (includePreferences) {
    values.english_level = payload.englishLevel;
    values.availability = payload.availability;
    values.work_authorization = payload.workAuthorization;
  }

  return values;
}

function professionalValues(
  payload: OnboardingPayload,
  userId: string,
  includePreferences: boolean,
) {
  const values: Record<string, unknown> = {
    user_id: userId,
    experience: payload.experience.trim(),
    previous_positions: optional(payload.previousPositions),
    years_of_experience: normalizeYears(payload.yearsOfExperience),
    education: optional(payload.education),
    skills: optional(payload.skills),
  };

  if (includePreferences) {
    values.preferred_positions = optional(payload.preferredPositions);
    values.preferred_industries = optional(payload.preferredIndustries);
    values.employment_types = payload.employmentTypes;
  }

  return values;
}

async function persistDraft(
  payload: OnboardingPayload,
  step: number,
  context: Awaited<ReturnType<typeof candidateContext>>,
): Promise<OnboardingActionResult> {
  if ("error" in context) return { error: context.error };

  const { user, supabase, t, locale } = context;
  const parsed = stepSchema(step, t).safeParse(payload);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? t("errors.generic") };
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .upsert(profileValues(payload, user.id, user.email!, locale, step >= 3), {
      onConflict: "id",
    });

  if (profileError) {
    console.error("[onboarding] profile save failed", profileError.message);
    return { error: t("errors.dbError") };
  }

  if (step >= 2) {
    const { error: professionalError } = await supabase
      .from("professional_profiles")
      .upsert(professionalValues(payload, user.id, step >= 3), {
        onConflict: "user_id",
      });

    if (professionalError) {
      console.error("[onboarding] professional save failed", professionalError.message);
      return { error: t("errors.dbError") };
    }
  }

  return { success: true };
}

export async function saveOnboardingDraft(
  payload: OnboardingPayload,
  step: number,
): Promise<OnboardingActionResult> {
  if (!Number.isInteger(step) || step < 1 || step > 3) {
    return { error: "Invalid step" };
  }

  const context = await candidateContext();
  const result = await persistDraft(payload, step, context);
  if (result.success) revalidatePath("/onboarding");
  return result;
}

export async function submitOnboarding(
  payload: OnboardingPayload,
): Promise<OnboardingActionResult> {
  const context = await candidateContext();
  if ("error" in context) return { error: context.error };

  const { user, supabase, t, locale } = context;

  const parsed = stepSchema(5, t).safeParse(payload);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? t("errors.generic") };
  }

  if (!payload.consent) return { error: t("validation.consentRequired") };

  const { data: currentResume, error: resumeError } = await supabase
    .from("resumes")
    .select("id")
    .eq("user_id", user.id)
    .eq("is_current", true)
    .maybeSingle();

  if (resumeError) {
    console.error("[onboarding] resume lookup failed", resumeError.message);
    return { error: t("errors.dbError") };
  }
  if (!currentResume) return { error: t("validation.resumeRequired") };

  const { error: profileError } = await supabase
    .from("profiles")
    .upsert(
      {
        ...profileValues(payload, user.id, user.email!, locale, true),
        profile_status: "submitted",
      },
      { onConflict: "id" },
    );

  if (profileError) {
    console.error("[onboarding] submit profile failed", profileError.message);
    return { error: t("errors.dbError") };
  }

  const { error: professionalError } = await supabase
    .from("professional_profiles")
    .upsert(professionalValues(payload, user.id, true), { onConflict: "user_id" });

  if (professionalError) {
    console.error("[onboarding] submit professional failed", professionalError.message);
    return { error: t("errors.dbError") };
  }

  const { data: activeConsent } = await supabase
    .from("consents")
    .select("id")
    .eq("user_id", user.id)
    .eq("consent_type", CONSENT_TYPE_DATA_PROCESSING)
    .is("withdrawn_at", null)
    .maybeSingle();

  if (!activeConsent) {
    const { error: consentError } = await supabase.from("consents").insert({
      user_id: user.id,
      consent_type: CONSENT_TYPE_DATA_PROCESSING,
      policy_version: POLICY_VERSION,
    });
    if (consentError) {
      console.error("[onboarding] consent save failed", consentError.message);
      return { error: t("errors.dbError") };
    }
  }

  revalidatePath("/onboarding");
  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function uploadResumeAction(formData: FormData): Promise<OnboardingActionResult> {
  const context = await candidateContext();
  if ("error" in context) return { error: context.error };

  const { user, supabase, t } = context;
  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return { error: t("validation.invalidFile") };
  }
  if (file.size > MAX_RESUME_BYTES) {
    return { error: t("validation.fileTooLarge") };
  }

  const isPdfName = file.name.toLowerCase().endsWith(".pdf");
  const isPdfType = file.type === "application/pdf";
  if (!isPdfName || !isPdfType) {
    return { error: t("validation.pdfOnly") };
  }

  const headerBytes = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  const header = String.fromCharCode(...headerBytes);
  if (header !== "%PDF-") {
    return { error: t("validation.invalidFile") };
  }

  const storagePath = `${user.id}/${crypto.randomUUID()}.pdf`;
  const fileName = file.name.slice(0, 200);

  const { error: uploadError } = await supabase.storage
    .from(RESUME_BUCKET)
    .upload(storagePath, file, {
      contentType: "application/pdf",
      upsert: false,
    });

  if (uploadError) {
    console.error("[onboarding] resume upload failed", uploadError.message);
    return { error: t("errors.uploadFailed") };
  }

  const { data: previousResume } = await supabase
    .from("resumes")
    .select("id")
    .eq("user_id", user.id)
    .eq("is_current", true)
    .maybeSingle();

  if (previousResume) {
    await supabase.from("resumes").update({ is_current: false }).eq("id", previousResume.id);
  }

  const { data: inserted, error: insertError } = await supabase
    .from("resumes")
    .insert({
      user_id: user.id,
      file_name: fileName,
      storage_path: storagePath,
      mime_type: "application/pdf",
      file_size: file.size,
      is_current: true,
    })
    .select("id, file_name, file_size, created_at")
    .single();

  if (insertError || !inserted) {
    console.error("[onboarding] resume metadata save failed", insertError?.message);
    if (previousResume) {
      await supabase.from("resumes").update({ is_current: true }).eq("id", previousResume.id);
    }
    await supabase.storage.from(RESUME_BUCKET).remove([storagePath]);
    return { error: t("errors.dbError") };
  }

  revalidatePath("/onboarding");
  revalidatePath("/dashboard", "layout");

  return {
    success: true,
    resume: {
      id: inserted.id as string,
      fileName: inserted.file_name as string,
      fileSize: inserted.file_size as number,
      createdAt: inserted.created_at as string,
    },
  };
}
