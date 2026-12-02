"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { isAdmin } from "@/lib/auth";
import { createTranslator, getMessages, type Translator } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n/server";
import { getSiteUrl } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/utils";
import {
  createForgotPasswordSchema,
  createLoginSchema,
  createRegisterSchema,
  createUpdatePasswordSchema,
} from "@/lib/validations/auth";

export interface AuthActionResult {
  error?: string;
  success?: string;
  needsConfirmation?: boolean;
}

async function translator(): Promise<Translator> {
  const locale = await getLocale();
  return createTranslator(getMessages(locale));
}

async function siteUrl(): Promise<string> {
  const headerStore = await headers();
  return getSiteUrl(headerStore.get("origin"));
}

function firstError(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? "Invalid input";
}

export async function loginAction(formData: FormData): Promise<AuthActionResult> {
  const t = await translator();
  const parsed = createLoginSchema(t).safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) return { error: firstError(parsed.error) };

  const nextPath = safeRedirectPath(formData.get("next"), "/dashboard");

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email.toLowerCase(),
      password: parsed.data.password,
    });

    if (error || !data.user) {
      const message = error?.message.toLowerCase() ?? "";
      if (message.includes("email not confirmed")) {
        return { error: t("auth.emailNotConfirmed") };
      }
      if (message.includes("invalid login credentials")) {
        return { error: t("auth.invalidCredentials") };
      }
      if (message.includes("rate limit") || message.includes("too many")) {
        return { error: t("errors.rateLimited") };
      }
      return { error: t("auth.invalidCredentials") };
    }

    if (await isAdmin(supabase, data.user.id)) {
      redirect("/admin");
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("profile_status")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!profile || profile.profile_status !== "submitted") {
      redirect("/onboarding");
    }

    redirect(nextPath);
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") throw error;
    if (typeof error === "object" && error !== null && "digest" in error) {
      throw error;
    }
    return { error: t("auth.genericError") };
  }
}

export async function registerAction(formData: FormData): Promise<AuthActionResult> {
  const t = await translator();
  const parsed = createRegisterSchema(t).safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) return { error: firstError(parsed.error) };

  try {
    const baseUrl = await siteUrl();
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email.toLowerCase(),
      password: parsed.data.password,
      options: {
        data: { full_name: parsed.data.fullName },
        emailRedirectTo: `${baseUrl}/auth/callback?next=/pricing`,
      },
    });

    if (error) {
      const message = error.message.toLowerCase();
      // Anti account-enumeration: do not reveal whether the email is already registered.
      if (message.includes("already registered") || message.includes("already exists")) {
        return { success: t("auth.checkEmail", { email: parsed.data.email }), needsConfirmation: true };
      }
      if (message.includes("rate limit") || message.includes("too many")) {
        return { error: t("errors.rateLimited") };
      }
      console.error("[auth] register failed", error.message);
      return { error: t("auth.genericError") };
    }

    if (data.session) {
      redirect("/pricing");
    }

    return {
      success: t("auth.checkEmail", { email: parsed.data.email }),
      needsConfirmation: true,
    };
  } catch (error) {
    if (typeof error === "object" && error !== null && "digest" in error) {
      throw error;
    }
    console.error("[auth] register threw", error instanceof Error ? error.message : error);
    return { error: t("auth.genericError") };
  }
}

export async function forgotPasswordAction(formData: FormData): Promise<AuthActionResult> {
  const t = await translator();
  const parsed = createForgotPasswordSchema(t).safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: firstError(parsed.error) };

  const baseUrl = await siteUrl();

  try {
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(parsed.data.email.toLowerCase(), {
      redirectTo: `${baseUrl}/auth/callback?next=/update-password`,
    });
  } catch {
    // Always respond the same way to avoid email enumeration.
  }

  return { success: t("auth.resetSent") };
}

export async function updatePasswordAction(formData: FormData): Promise<AuthActionResult> {
  const t = await translator();
  const parsed = createUpdatePasswordSchema(t).safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { error: t("auth.invalidResetLink") };

    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) {
      if (error.message.toLowerCase().includes("same password")) {
        return { error: t("auth.samePassword") };
      }
      return { error: t("auth.genericError") };
    }

    // Sensitive account recovery: revoke other sessions, keep this one.
    await supabase.auth.signOut({ scope: "others" }).catch(() => {});

    return { success: t("auth.passwordUpdated") };
  } catch {
    return { error: t("auth.genericError") };
  }
}

export async function logoutAction() {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } finally {
    redirect("/");
  }
}
