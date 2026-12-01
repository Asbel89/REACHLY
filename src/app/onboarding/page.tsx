import { LogOut } from "lucide-react";
import { redirect } from "next/navigation";

import { logoutAction } from "@/actions/auth";
import { LanguageSwitcher } from "@/components/language-switcher";
import { OnboardingWizard } from "@/components/onboarding/wizard";
import { Avatar } from "@/components/ui/avatar";
import { Logo } from "@/components/ui/logo";
import { isCurrentUserAdmin, requireUser } from "@/lib/auth";
import { CONSENT_TYPE_DATA_PROCESSING } from "@/lib/constants";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type { ProfessionalProfile, Profile } from "@/types/db";
import type { OnboardingInitialData } from "@/types/onboarding";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const user = await requireUser();
  if (await isCurrentUserAdmin()) redirect("/admin");

  const { t } = await getI18n();
  const params = await searchParams;
  const supabase = await createClient();

  const [profileQuery, professionalQuery, resumeQuery, consentQuery] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("professional_profiles").select("*").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("resumes")
      .select("id, file_name, file_size, created_at")
      .eq("user_id", user.id)
      .eq("is_current", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("consents")
      .select("id")
      .eq("user_id", user.id)
      .eq("consent_type", CONSENT_TYPE_DATA_PROCESSING)
      .is("withdrawn_at", null)
      .limit(1)
      .maybeSingle(),
  ]);

  const profile = (profileQuery.data as Profile | null) ?? null;
  const professional = (professionalQuery.data as ProfessionalProfile | null) ?? null;
  const isSubmitted = profile?.profile_status === "submitted";
  const isEdit = isSubmitted && params.edit === "1";

  if (isSubmitted && !isEdit) redirect("/dashboard");

  const metadataName =
    typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "";

  const resumeRow = resumeQuery.data;

  const initial: OnboardingInitialData = {
    formValues: {
      fullName: profile?.full_name || metadataName,
      email: user.email ?? profile?.email ?? "",
      phone: profile?.phone ?? "",
      whatsapp: profile?.whatsapp ?? "",
      location: profile?.location ?? "",
      eircode: profile?.eircode ?? "",
      experience: professional?.experience ?? "",
      previousPositions: professional?.previous_positions ?? "",
      yearsOfExperience:
        professional?.years_of_experience != null
          ? String(professional.years_of_experience)
          : "",
      education: professional?.education ?? "",
      skills: professional?.skills ?? "",
      preferredPositions: professional?.preferred_positions ?? "",
      preferredIndustries: professional?.preferred_industries ?? "",
      employmentTypes: Array.isArray(professional?.employment_types)
        ? professional.employment_types
        : [],
      englishLevel: profile?.english_level ?? "",
      availability: profile?.availability ?? "",
      workAuthorization: profile?.work_authorization ?? "",
      consent: Boolean(consentQuery.data),
    },
    resume: resumeRow
      ? {
          id: resumeRow.id as string,
          fileName: resumeRow.file_name as string,
          fileSize: resumeRow.file_size as number,
          createdAt: resumeRow.created_at as string,
        }
      : null,
    consentActive: Boolean(consentQuery.data),
    isEdit,
  };

  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-slate-200 bg-white">
        <div className="container-page flex h-16 items-center justify-between gap-3">
          <Logo />
          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher />
            <span className="hidden items-center gap-2 border-l border-slate-200 pl-3 sm:flex">
              <Avatar name={initial.formValues.fullName || user.email || "?"} />
              <span className="min-w-0">
                <span className="block max-w-[180px] truncate text-xs font-semibold text-navy-900">
                  {initial.formValues.fullName || t("dashboard.nav.profile")}
                </span>
                <span className="block max-w-[180px] truncate text-[11px] text-slate-400">
                  {user.email}
                </span>
              </span>
            </span>
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-navy-900"
              >
                <LogOut className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">{t("dashboard.nav.logout")}</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="container-narrow max-w-4xl py-8 sm:py-10">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
            {isEdit ? t("onboarding.editTitle") : t("onboarding.title")}
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-navy-900">
            {isEdit ? t("onboarding.editTitle") : t("onboarding.title")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-500">
            {isEdit ? t("onboarding.editSubtitle") : t("onboarding.subtitle")}
          </p>
        </div>

        <OnboardingWizard initial={initial} />
      </main>
    </div>
  );
}
