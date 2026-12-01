import { KeyRound, Languages, Mail, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";

import {
  ConsentPanel,
  ContactSettingsForm,
  PasswordSettingsForm,
} from "@/components/dashboard/settings-forms";
import { LanguageSwitcher } from "@/components/language-switcher";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { getMyProfile, requireUser } from "@/lib/auth";
import { CONSENT_TYPE_DATA_PROCESSING } from "@/lib/constants";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type { Consent } from "@/types/db";

export default async function SettingsPage() {
  const user = await requireUser();
  const { t } = await getI18n();
  const profile = await getMyProfile();
  const supabase = await createClient();

  const { data } = await supabase
    .from("consents")
    .select("*")
    .eq("user_id", user.id)
    .eq("consent_type", CONSENT_TYPE_DATA_PROCESSING)
    .order("granted_at", { ascending: false });

  const consents = (data ?? []) as Consent[];
  const activeConsent = consents.find((consent) => !consent.withdrawn_at) ?? null;
  const latestConsent = consents[0] ?? null;
  const withdrawnConsent =
    consents.find((consent) => consent.withdrawn_at !== null) ?? latestConsent;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={t("dashboard.settingsTitle")}
        description={t("dashboard.settingsSubtitle")}
      />

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader
              title={t("settings.personalInfoTitle")}
              description={t("settings.personalInfoSubtitle")}
            />
            <CardContent>
              <ContactSettingsForm
                defaultValues={{
                  fullName: profile?.full_name ?? "",
                  phone: profile?.phone ?? "",
                  whatsapp: profile?.whatsapp ?? "",
                  location: profile?.location ?? "",
                  eircode: profile?.eircode ?? "",
                }}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title={t("settings.passwordTitle")}
              description={t("dashboard.securityHint")}
            />
            <CardContent>
              <PasswordSettingsForm />
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title={t("settings.consentTitle")}
              description={t("settings.consentSubtitle")}
            />
            <CardContent>
              <ConsentPanel
                active={Boolean(activeConsent)}
                grantedAt={activeConsent?.granted_at ?? latestConsent?.granted_at ?? null}
                withdrawnAt={withdrawnConsent?.withdrawn_at ?? null}
              />
              <div className="mt-4 border-t border-slate-100 pt-3">
                <Link
                  href="/privacy"
                  className="text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline"
                >
                  {t("settings.privacyLink")}
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t("settings.accountTitle")} />
            <CardContent className="space-y-4">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-slate-100">
                  <Mail className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                    {t("settings.accountEmail")}
                  </p>
                  <p className="mt-0.5 break-all text-sm font-medium text-navy-900">
                    {user.email ?? profile?.email}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {t("settings.accountEmailHint")}
                  </p>
                </div>
              </div>
              <Link
                href="/onboarding?edit=1"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                <UserRound className="size-3.5" aria-hidden />
                {t("dashboard.profileEdit")}
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title={t("settings.languageTitle")}
              description={t("settings.languageSubtitle")}
            />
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
            <CardHeader title={t("dashboard.dangerZone")} />
            <CardContent className="space-y-3 text-sm leading-relaxed text-slate-600">
              <p className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
                {t("landing.processPoints.two")}
              </p>
              <p className="flex items-start gap-2">
                <KeyRound className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
                {t("auth.secureNote")}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
