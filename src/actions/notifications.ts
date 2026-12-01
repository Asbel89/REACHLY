"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export interface NotificationActionResult {
  error?: string;
  success?: boolean;
}

export async function markNotificationReadAction(
  notificationId: string,
): Promise<NotificationActionResult> {
  const { t } = await getI18n();
  const user = await getCurrentUser();
  if (!user) return { error: t("errors.unauthorized") };

  if (typeof notificationId !== "string" || notificationId.length === 0) {
    return { error: t("errors.notFound") };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", notificationId)
    .eq("user_id", user.id)
    .eq("is_read", false);

  if (error) {
    console.error("[notifications] mark read failed", error.message);
    return { error: t("errors.dbError") };
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/notifications");
  return { success: true };
}

export async function markAllNotificationsReadAction(): Promise<NotificationActionResult> {
  const { t } = await getI18n();
  const user = await getCurrentUser();
  if (!user) return { error: t("errors.unauthorized") };

  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", user.id)
    .eq("is_read", false);

  if (error) {
    console.error("[notifications] mark all read failed", error.message);
    return { error: t("errors.dbError") };
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/notifications");
  return { success: true };
}

export async function markNotificationReadFormAction(formData: FormData): Promise<void> {
  await markNotificationReadAction(String(formData.get("id") ?? ""));
}

export async function markAllNotificationsReadFormAction(): Promise<void> {
  await markAllNotificationsReadAction();
}
