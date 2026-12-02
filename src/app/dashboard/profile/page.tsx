import { CalendarDays, FileText, Pencil, Settings2 } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { DetailItem, DetailList } from "@/components/ui/detail-list";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
import { getActiveConsent, getMyProfile, requireUser } from "@/lib/auth";
import {
  AVAILABILITY_OPTIONS,
  EMPLOYMENT_TYPES,
  ENGLISH_LEVELS,
  WORK_AUTHORIZATIONS,
} from "@/lib/constants";
import { formatDate } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { formatOsNumber } from "@/lib/os";
import { createClient } from "@/lib/supabase/server";
import type { ProfessionalProfile } from "@/types/db";

export default async function ProfilePage() {
  const user = await requireUser();
  const profile = await getMyProfile();
  const { t, locale } = await getI18n();

  if (!profile) {
    return (
      <div className="animate-fade-in">
        <PageHeader
          title={t("dashboard.profileTitle")}
          description={t("dashboard.profileSubtitle")}
        />
        <div className="mt-6">
          <EmptyState
            icon={Settings2}
            title={t("dashboard.profileEmpty")}
            description={t("dashboard.completeProfileBody")}
            action={
              <Link href="/onboarding" className={buttonVariants({ size: "sm" })}>
                {t("dashboard.completeProfileCta")}
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const [professionalResult, consent, resumeResult, subscriptionResult] = await Promise.all([
    supabase
      .from("professional_profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle(),
    getActiveConsent(supabase, user.id),
    supabase
      .from("resumes")
      .select("id, file_name")
      .eq("user_id", user.id)
      .eq("is_current", true)
      .maybeSingle(),
    supabase
      .from("candidate_subscriptions")
      .select("applications_completed, plan_id, status")
      .eq("candidate_id", user.id)
      .in("status", ["awaiting_activation", "active", "suspended"])
      .order("selected_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const professional = (professionalResult.data as ProfessionalProfile | null) ?? null;
  const resume = resumeResult.data;
  const subscription = subscriptionResult.data as { applications_completed?: boolean; plan_id?: string; status?: string } | null;

  function optionLabel(
    options: readonly { value: string; labelKey: string }[],
    value: string | null,
  ) {
    if (!value) return "";
    const option = options.find((item) => item.value === value);
    return option ? t(option.labelKey) : value;
  }

  const employmentLabels = (professional?.employment_types ?? [])
    .map((value) => optionLabel(EMPLOYMENT_TYPES, value))
    .filter(Boolean)
    .join(", ");

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={t("dashboard.profileTitle")}
        description={t("dashboard.profileSubtitle")}
        actions={
          <>
            {resume && (
              <a
                href={`/api/resumes/${resume.id}`}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                <FileText className="size-3.5" aria-hidden />
                {t("dashboard.cvView")}
              </a>
            )}
            <Link
              href="/onboarding?edit=1"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              <Pencil className="size-3.5" aria-hidden />
              {t("dashboard.profileEdit")}
            </Link>
          </>
        }
      />

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader
              title={t("dashboard.personalSection")}
              action={
                <>
                  <Badge
                    variant={profile.profile_status === "submitted" ? "green" : "amber"}
                  >
                    {t(`options.profileStatus.${profile.profile_status}`)}
                  </Badge>
                  {subscription?.applications_completed ? (
                    <Badge variant="green">Quantidade comprada de candidaturas enviada</Badge>
                  ) : null}
                </>
              }
            />
            <CardContent>
              <DetailList>
                <DetailItem
                  label="OS (Ordem de Serviço)"
                  value={formatOsNumber(profile.os_number)}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.fullName")}
                  value={profile.full_name}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.email")}
                  value={user.email ?? profile.email}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.phone")}
                  value={profile.phone}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.whatsapp")}
                  value={profile.whatsapp}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.location")}
                  value={profile.location}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.eircode")}
                  value={profile.eircode}
                  notProvided={t("common.notAvailable")}
                />
              </DetailList>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title={t("dashboard.professionalSection")} />
            <CardContent>
              <DetailList>
                <DetailItem
                  label={t("onboarding.experience")}
                  value={professional?.experience}
                  wide
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.previousPositions")}
                  value={professional?.previous_positions}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.years")}
                  value={
                    professional?.years_of_experience != null
                      ? `${professional.years_of_experience} ${t("onboarding.yearsSuffix")}`
                      : ""
                  }
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.education")}
                  value={professional?.education}
                  wide
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.skills")}
                  value={professional?.skills}
                  wide
                  notProvided={t("common.notAvailable")}
                />
              </DetailList>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t("dashboard.preferencesSection")} />
            <CardContent>
              <DetailList className="sm:grid-cols-1">
                <DetailItem
                  label={t("onboarding.preferredPositions")}
                  value={professional?.preferred_positions}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.preferredIndustries")}
                  value={professional?.preferred_industries}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.employmentTypes")}
                  value={employmentLabels}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.englishLevel")}
                  value={optionLabel(ENGLISH_LEVELS, profile.english_level)}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.availability")}
                  value={optionLabel(AVAILABILITY_OPTIONS, profile.availability)}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.workAuthorization")}
                  value={optionLabel(WORK_AUTHORIZATIONS, profile.work_authorization)}
                  notProvided={t("common.notAvailable")}
                />
              </DetailList>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title={t("dashboard.consentSection")}
              action={
                <Link
                  href="/dashboard/settings"
                  className="text-xs font-medium text-brand-600 hover:text-brand-700"
                >
                  {t("dashboard.manageConsent")}
                </Link>
              }
            />
            <CardContent>
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-slate-100">
                  <CalendarDays className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  {consent ? (
                    <>
                      <Badge variant="green">{t("admin.activeConsent")}</Badge>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {t("dashboard.consentActive", {
                          date: formatDate(consent.granted_at, locale),
                        })}
                      </p>
                    </>
                  ) : (
                    <>
                      <Badge variant="amber">{t("admin.noActiveConsent")}</Badge>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {t("dashboard.consentNone")}
                      </p>
                    </>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
