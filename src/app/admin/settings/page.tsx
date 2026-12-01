import {
  BookOpen,
  Database,
  HardDrive,
  Languages,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { LanguageSwitcher } from "@/components/language-switcher";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { DetailItem, DetailList } from "@/components/ui/detail-list";
import { PageHeader } from "@/components/ui/page-header";
import { getMyProfile, requireAdmin } from "@/lib/auth";
import { POLICY_VERSION, RESUME_BUCKET } from "@/lib/constants";
import { getI18n } from "@/lib/i18n/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

export default async function AdminSettingsPage() {
  const user = await requireAdmin();
  const profile = await getMyProfile();
  const { t } = await getI18n();
  const config = getSupabaseConfig();

  const items = [
    {
      key: "supabase",
      icon: Database,
      title: t("admin.supabaseStatus"),
      value: config.configured ? t("common.yes") : t("common.no"),
      ok: config.configured,
      hint: t("admin.environmentSubtitle"),
    },
    {
      key: "storage",
      icon: HardDrive,
      title: t("admin.storageBucket"),
      value: RESUME_BUCKET,
      ok: true,
      hint: t("onboarding.cvSubtitle"),
    },
    {
      key: "policy",
      icon: ShieldCheck,
      title: t("admin.policyVersion"),
      value: POLICY_VERSION,
      ok: true,
      hint: t("settings.consentSubtitle"),
    },
    {
      key: "realtime",
      icon: RefreshCw,
      title: t("admin.realtime"),
      value: t("admin.realtimeEnabled"),
      ok: true,
      hint: t("admin.environmentSubtitle"),
    },
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow={t("admin.role")}
        title={t("admin.settingsTitle")}
        description={t("admin.settingsSubtitle")}
      />

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader
              title={t("admin.environmentTitle")}
              description={t("admin.environmentSubtitle")}
            />
            <CardContent>
              <ul className="grid gap-4 sm:grid-cols-2">
                {items.map((item) => (
                  <li
                    key={item.key}
                    className="flex items-start gap-3 rounded-lg border border-slate-200 p-4"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-slate-100">
                      <item.icon className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                        {item.title}
                      </p>
                      <p className="mt-1 flex items-center gap-2 break-words text-sm font-semibold text-navy-900">
                        {item.value}
                        <Badge variant={item.ok ? "green" : "amber"}>
                          {item.ok ? t("common.yes") : t("common.no")}
                        </Badge>
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        {item.hint}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title={t("admin.docsTitle")} />
            <CardContent>
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-slate-100">
                  <BookOpen className="size-4" aria-hidden />
                </span>
                <p className="text-sm leading-relaxed text-slate-600">
                  {t("admin.docsBody")}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t("admin.adminAccount")} />
            <CardContent>
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy-50 text-navy-700">
                  <UserRound className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-navy-900">
                    {profile?.full_name || user.email || "Admin"}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {user.email ?? profile?.email ?? ""}
                  </p>
                  <div className="mt-2">
                    <Badge variant="navy">{t("admin.role")}</Badge>
                  </div>
                </div>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-4">
                <DetailList className="sm:grid-cols-1">
                  <DetailItem
                    label={t("admin.table.joined")}
                    value={profile?.created_at ? profile.created_at.slice(0, 10) : null}
                    notProvided={t("common.notAvailable")}
                  />
                  <DetailItem
                    label={t("admin.table.profileStatus")}
                    value={
                      profile ? t(`options.profileStatus.${profile.profile_status}`) : null
                    }
                    notProvided={t("common.notAvailable")}
                  />
                </DetailList>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title={t("admin.languageTitle")} />
            <CardContent>
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-slate-100">
                  <Languages className="size-4" aria-hidden />
                </span>
                <LanguageSwitcher />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title={t("admin.adminOnlyNote")} />
            <CardContent>
              <p className="flex items-start gap-2 text-sm leading-relaxed text-slate-600">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
                {t("admin.accessBody")}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
