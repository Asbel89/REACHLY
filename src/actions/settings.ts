"use server";

import { revalidatePath } from "next/cache";

import { getActiveConsent, getCurrentUser } from "@/lib/auth";
import { CONSENT_TYPE_DATA_PROCESSING, POLICY_VERSION } from "@/lib/constants";
import { getI18n } from "@/lib/i18n/server";
import { rateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { createContactSchema } from "@/lib/validations/settings";
import { createUpdatePasswordSchema } from "@/lib/validations/auth";

export interface SettingsActionResult {
  error?: string;
  success?: boolean;
}

export async function updateContactAction(formData: FormData): Promise<SettingsActionResult> {
  const { t } = await getI18n();
  const user = await getCurrentUser();
  if (!user) return { error: t("errors.unauthorized") };

  const parsed = createContactSchema(t).safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone"),
    whatsapp: formData.get("whatsapp"),
    location: formData.get("location"),
    eircode: formData.get("eircode"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? t("validation.required") };
  }

  const optional = (value: string) => {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: optional(parsed.data.phone),
      whatsapp: optional(parsed.data.whatsapp),
      location: optional(parsed.data.location),
      eircode: optional(parsed.data.eircode),
    })
    .eq("id", user.id);

  if (error) {
    console.error("[settings] contact update failed", error.message);
    return { error: t("errors.dbError") };
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/profile");
  return { success: true };
}

export async function changePasswordAction(formData: FormData): Promise<SettingsActionResult> {
  const { t } = await getI18n();
  const user = await getCurrentUser();
  if (!user) return { error: t("errors.unauthorized") };

  const parsed = createUpdatePasswordSchema(t).safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? t("validation.required") };
  }

  // Re-authentication for a sensitive operation: require the current password.
  const currentPassword = String(formData.get("currentPassword") ?? "");
  if (!currentPassword) return { error: t("settings.currentPasswordRequired") };

  const supabase = await createClient();

  // Rate-limit password-change attempts per user.
  const pwChangeLimit = rateLimit(`change-password:${user.id}`, 5, 15 * 60 * 1000);
  if (!pwChangeLimit.ok) return { error: t("errors.rateLimited") };

  // Verify the current password against Supabase Auth before changing it.
  const { error: reauthError } = await supabase.auth.signInWithPassword({
    email: user.email ?? "",
    password: currentPassword,
  });
  if (reauthError) {
    return { error: t("settings.currentPasswordInvalid") };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });

  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes("same password")) return { error: t("auth.samePassword") };
    if (message.includes("rate limit") || message.includes("too many")) {
      return { error: t("errors.rateLimited") };
    }
    console.error("[settings] password change failed", error.message);
    return { error: t("auth.genericError") };
  }

  // Sensitive operation: revoke other sessions, keep this one.
  await supabase.auth.signOut({ scope: "others" }).catch(() => {});

  return { success: true };
}

export async function withdrawConsentAction(): Promise<SettingsActionResult> {
  const { t } = await getI18n();
  const user = await getCurrentUser();
  if (!user) return { error: t("errors.unauthorized") };

  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_consent");

  if (error) {
    console.error("[settings] consent withdrawal failed", error.message);
    return { error: t("errors.dbError") };
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/profile");
  return { success: true };
}

export async function grantConsentAction(): Promise<SettingsActionResult> {
  const { t } = await getI18n();
  const user = await getCurrentUser();
  if (!user) return { error: t("errors.unauthorized") };

  const supabase = await createClient();
  const active = await getActiveConsent(supabase, user.id);
  if (active) return { success: true };

  const { error } = await supabase.from("consents").insert({
    user_id: user.id,
    consent_type: CONSENT_TYPE_DATA_PROCESSING,
    policy_version: POLICY_VERSION,
  });

  if (error) {
    // A parallel grant may have won the partial unique index; treat it as success.
    if (error.code === "23505") return { success: true };
    console.error("[settings] consent grant failed", error.message);
    return { error: t("errors.dbError") };
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/profile");
  return { success: true };
}
