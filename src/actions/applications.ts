"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export interface ApplicationActionResult {
  error?: string;
  success?: boolean;
}

export async function withdrawApplicationAction(
  applicationId: string,
): Promise<ApplicationActionResult> {
  const { t } = await getI18n();
  const user = await getCurrentUser();
  if (!user) return { error: t("errors.unauthorized") };

  if (typeof applicationId !== "string" || applicationId.length === 0) {
    return { error: t("errors.applicationNotFound") };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_application", {
    p_application_id: applicationId,
  });

  if (error) {
    console.error("[applications] withdraw failed", error.message);
    if (error.message.includes("invalid_status")) {
      return { error: t("applications.cannotWithdraw") };
    }
    if (error.message.includes("not_found")) {
      return { error: t("errors.applicationNotFound") };
    }
    return { error: t("applications.withdrawError") };
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/applications");
  revalidatePath(`/dashboard/applications/${applicationId}`);

  return { success: true };
}
