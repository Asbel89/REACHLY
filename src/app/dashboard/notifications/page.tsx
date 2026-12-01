import { Bell, CheckCheck, ExternalLink } from "lucide-react";
import Link from "next/link";

import {
  markAllNotificationsReadFormAction,
  markNotificationReadFormAction,
} from "@/actions/notifications";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/utils";
import type { NotificationRecord } from "@/types/db";

export default async function NotificationsPage() {
  const user = await requireUser();
  const { t, locale } = await getI18n();
  const supabase = await createClient();

  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const notifications = (data ?? []) as NotificationRecord[];
  const unread = notifications.filter((item) => !item.is_read).length;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={t("dashboard.notificationsTitle")}
        description={t("dashboard.notificationsSubtitle")}
        actions={
          unread > 0 ? (
            <form action={markAllNotificationsReadFormAction}>
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-navy-900 shadow-sm transition-colors hover:bg-slate-50"
              >
                <CheckCheck className="size-3.5" aria-hidden />
                {t("dashboard.markAllRead")}
              </button>
            </form>
          ) : (
            <Badge variant="green">{t("dashboard.allReadShort")}</Badge>
          )
        }
      />

      <div className="mt-6">
        {notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={t("dashboard.noNotificationsTitle")}
            description={t("dashboard.noNotificationsBody")}
          />
        ) : (
          <Card className="overflow-hidden">
            <ul className="divide-y divide-slate-100">
              {notifications.map((notification) => (
                <li
                  key={notification.id}
                  className={
                    notification.is_read
                      ? "px-5 py-4"
                      : "border-l-2 border-brand-500 bg-brand-50/30 px-5 py-4"
                  }
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-navy-900">
                          {notification.title}
                        </p>
                        {!notification.is_read && (
                          <Badge variant="blue">{t("dashboard.unread")}</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600">
                        {notification.message}
                      </p>
                      <p className="mt-1.5 text-[11px] text-slate-400">
                        {formatDateTime(notification.created_at, locale)}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {notification.link && (
                        <Link
                          href={safeRedirectPath(notification.link, "/dashboard")}
                          className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
                        >
                          {t("notifications.viewApplication")}
                          <ExternalLink className="size-3" aria-hidden />
                        </Link>
                      )}
                      {!notification.is_read && (
                        <form action={markNotificationReadFormAction}>
                          <input type="hidden" name="id" value={notification.id} />
                          <button
                            type="submit"
                            className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-navy-900"
                          >
                            {t("dashboard.markRead")}
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
