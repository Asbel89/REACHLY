import {
  ArrowLeft,
  Briefcase,
  FileText,
  Plus,
  ShieldCheck,
  ShieldOff,
  UserRound,
} from "lucide-react";
import Link from "next/link";

import { CandidateCvSummary } from "@/components/admin/candidate-cv-summary";
import { AdminResumeUploader, type AdminResumeFile } from "@/components/admin/admin-resume-uploader";
import { adminRemoveApplicationFileFormAction } from "@/actions/admin-application-file";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { DetailItem, DetailList } from "@/components/ui/detail-list";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireAdmin } from "@/lib/auth";
import {
  AVAILABILITY_OPTIONS,
  CONSENT_TYPE_DATA_PROCESSING,
  EMPLOYMENT_TYPES,
  ENGLISH_LEVELS,
  WORK_AUTHORIZATIONS,
  type ApplicationStatus,
} from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { buildCandidateCvSummary } from "@/lib/candidate-summary";
import { getPlan } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import type {
  Application,
  Consent,
  Profile,
  ProfessionalProfile,
  Resume,
} from "@/types/db";

function optionLabel(
  options: readonly { value: string; labelKey: string }[],
  value: string | null,
  t: (key: string) => string,
): string {
  if (!value) return "";
  const option = options.find((item) => item.value === value);
  return option ? t(option.labelKey) : value;
}

export default async function AdminCandidateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const { id } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!data) {
    return (
      <div className="animate-fade-in">
        <Link
          href="/admin/candidates"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-navy-900"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          {t("admin.backToCandidates")}
        </Link>
        <div className="mt-6">
          <EmptyState
            icon={UserRound}
            title={t("admin.noCandidatesTitle")}
            description={t("admin.noCandidatesBody")}
            action={
              <Link
                href="/admin/candidates"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                {t("admin.backToCandidates")}
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const profile = data as Profile;

  const [professionalResult, resumeResult, consentResult, applicationResult, applicationFileResult, adminResumeResult] =
    await Promise.all([
      supabase
        .from("professional_profiles")
        .select("*")
        .eq("user_id", profile.id)
        .maybeSingle(),
      supabase
        .from("resumes")
        .select("*")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("consents")
        .select("*")
        .eq("user_id", profile.id)
        .eq("consent_type", CONSENT_TYPE_DATA_PROCESSING)
        .order("granted_at", { ascending: false }),
      supabase
        .from("applications")
        .select("*")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("candidate_application_files")
        .select("id, file_name, storage_path, created_at, updated_at")
        .eq("user_id", profile.id)
        .maybeSingle(),
      supabase
        .from("user_resume_files")
        .select("id, file_name, file_size, created_at, updated_at")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false }),
    ]);

  // REACHLY plans & quota + desired categories (migration 0003; tolerate absence).
  const [categoriesResult, subscriptionResult, quotaResult] = await Promise.all([
    supabase.from("candidate_job_categories").select("category").eq("candidate_id", profile.id).order("category", { ascending: true }),
    supabase.from("candidate_subscriptions").select("plan_id, status, payment_status").eq("candidate_id", profile.id).in("status", ["awaiting_activation", "active", "suspended"]).order("selected_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("application_quotas").select("total_allowed, total_submitted, total_remaining").eq("candidate_id", profile.id).maybeSingle(),
  ]);

  const professional = (professionalResult.data as ProfessionalProfile | null) ?? null;
  const resumes = (resumeResult.data ?? []) as Resume[];
  const consents = (consentResult.data ?? []) as Consent[];
  const applications = (applicationResult.data ?? []) as Application[];
  const applicationFile = applicationFileResult.data as { id: string; file_name: string; storage_path: string; created_at: string; updated_at: string } | null;
  const adminResumes = (adminResumeResult.data ?? []) as (AdminResumeFile & { updated_at?: string })[];

  const jobCategories = ((categoriesResult.data ?? []) as { category: string }[]).map((c) => c.category);
  const subscription = (subscriptionResult.data ?? null) as { plan_id: string; status: string; payment_status: string } | null;
  const quota = (quotaResult.data ?? null) as { total_allowed: number; total_submitted: number; total_remaining: number } | null;
  const plan = subscription?.plan_id ? getPlan(subscription.plan_id) : undefined;

  const cvSummary = buildCandidateCvSummary(profile, professional, resumes, consents, applications, {
    jobCategories,
    planName: plan?.name ?? null,
    planStatus: subscription?.status ?? null,
    maxJobCategories: plan?.maxJobCategories ?? null,
    totalAllowed: quota?.total_allowed ?? null,
    totalSubmitted: quota?.total_submitted ?? null,
    totalRemaining: quota?.total_remaining ?? null,
  });

  const activeConsent = consents.find((consent) => !consent.withdrawn_at) ?? null;
  const latestConsent = consents[0] ?? null;
  const withdrawnConsent =
    consents.find((consent) => consent.withdrawn_at !== null) ?? latestConsent;
  const currentResume = resumes.find((resume) => resume.is_current) ?? resumes[0] ?? null;

  const employmentLabels = (professional?.employment_types ?? [])
    .map((value) => optionLabel(EMPLOYMENT_TYPES, value, t))
    .filter(Boolean)
    .join(", ");

  const canCreateApplication =
    profile.profile_status === "submitted" && Boolean(activeConsent);

  return (
    <div className="animate-fade-in">
      <Link
        href="/admin/candidates"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-navy-900"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        {t("admin.backToCandidates")}
      </Link>

      <PageHeader
        className="mt-4"
        eyebrow={t("admin.role")}
        title={profile.full_name}
        description={t("admin.candidateSubtitle")}
        actions={
          <>
            <Badge variant={profile.profile_status === "submitted" ? "green" : "amber"}>
              {t(`options.profileStatus.${profile.profile_status}`)}
            </Badge>
            {currentResume && (
              <a
                href={`/api/resumes/${currentResume.id}`}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                <FileText className="size-3.5" aria-hidden />
                {t("admin.openResume")}
              </a>
            )}
            {canCreateApplication && (
              <Link
                href={`/admin/applications/new?candidate=${profile.id}`}
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                <Plus className="size-3.5" aria-hidden />
                {t("admin.createApplication")}
              </Link>
            )}
          </>
        }
      />

      {!canCreateApplication && (
        <div className="mt-5">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
            {t("admin.noConsentWarning")}
          </div>
        </div>
      )}

      {/* Complete candidate summary to copy/paste into an AI to generate a CV */}
      <CandidateCvSummary text={cvSummary} />

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader title={t("admin.candidatePersonal")} />
            <CardContent>
              <DetailList>
                <DetailItem
                  label={t("onboarding.fullName")}
                  value={profile.full_name}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.email")}
                  value={profile.email}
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
                <DetailItem
                  label={t("admin.table.joined")}
                  value={formatDate(profile.created_at, locale)}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("admin.updatedOn")}
                  value={formatDateTime(profile.updated_at, locale)}
                  notProvided={t("common.notAvailable")}
                />
              </DetailList>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title={t("admin.candidateProfessional")} />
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

          <Card>
            <CardHeader title={t("admin.candidateApplications")} />
            <CardContent className="space-y-4 p-5">
              {applicationFile ? (
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Arquivo de Candidaturas</p>
                  <p className="mt-1 text-sm font-semibold text-navy-900">{applicationFile.file_name}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{applicationFile.updated_at || applicationFile.created_at}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <a href={`/api/application-file?admin=1&userId=${profile.id}`} className={buttonVariants({ variant: "secondary", size: "sm" })} target="_blank" rel="noreferrer">Abrir PDF</a>
                    <form action={adminRemoveApplicationFileFormAction}>
                      <input type="hidden" name="candidateId" value={profile.id} />
                      <Button type="submit" variant="danger" size="sm">Remover PDF (somente admin)</Button>
                    </form>
                  </div>
                </div>
              ) : null}
            </CardContent>
            <CardContent className="p-0">
              {applications.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={Briefcase}
                    title={t("admin.candidateNoApplications")}
                    description={t("admin.createSubtitle")}
                  />
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {applications.map((application) => {
                    const status = application.status as ApplicationStatus;
                    return (
                      <li key={application.id}>
                        <Link
                          href={`/admin/applications/${application.id}`}
                          className="flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-navy-900">
                              {application.company_name}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {application.job_position}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-400">
                              {t("admin.registeredOn")}{" "}
                              {formatDate(application.created_at, locale)}
                            </p>
                          </div>
                          <StatusBadge
                            status={status}
                            label={t(`statuses.${status}`)}
                          />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t("admin.candidatePreferences")} />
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
                  value={optionLabel(ENGLISH_LEVELS, profile.english_level, t)}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.availability")}
                  value={optionLabel(AVAILABILITY_OPTIONS, profile.availability, t)}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("onboarding.workAuthorization")}
                  value={optionLabel(WORK_AUTHORIZATIONS, profile.work_authorization, t)}
                  notProvided={t("common.notAvailable")}
                />
              </DetailList>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title={t("admin.candidateConsent")}
              action={
                <Badge variant={activeConsent ? "green" : "amber"}>
                  {activeConsent
                    ? t("admin.activeConsent")
                    : t("admin.noActiveConsent")}
                </Badge>
              }
            />
            <CardContent>
              <div className="flex items-start gap-3">
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                    activeConsent
                      ? "bg-emerald-50 text-emerald-600"
                      : "bg-amber-50 text-amber-600"
                  }`}
                >
                  {activeConsent ? (
                    <ShieldCheck className="size-4" aria-hidden />
                  ) : (
                    <ShieldOff className="size-4" aria-hidden />
                  )}
                </span>
                <div className="min-w-0">
                  {activeConsent ? (
                    <p className="text-sm leading-relaxed text-slate-600">
                      {t("admin.consentActive", {
                        date: formatDate(activeConsent.granted_at, locale),
                      })}
                    </p>
                  ) : withdrawnConsent?.withdrawn_at ? (
                    <p className="text-sm leading-relaxed text-slate-600">
                      {t("admin.consentInactive", {
                        date: formatDate(withdrawnConsent.withdrawn_at, locale),
                      })}
                    </p>
                  ) : (
                    <p className="text-sm leading-relaxed text-slate-600">
                      {t("admin.consentNone")}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title={t("admin.candidateResume")}
              action={
                resumes.length > 0 ? (
                  <Badge variant="outline">{resumes.length}</Badge>
                ) : null
              }
            />
            <CardContent>
              {resumes.length === 0 ? (
                <p className="text-sm text-slate-500">{t("admin.candidateNoResume")}</p>
              ) : (
                <ul className="space-y-3">
                  {resumes.map((resume) => (
                    <li key={resume.id} className="flex items-start gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                        <FileText className="size-4" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-navy-900">
                            {resume.file_name}
                          </p>
                          {resume.is_current && (
                            <Badge variant="green">{t("admin.currentResumeOption")}</Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {formatDate(resume.created_at, locale)}
                        </p>
                        <a
                          href={`/api/resumes/${resume.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-block text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline"
                        >
                          {t("admin.openResume")}
                        </a>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title="Currículos enviados pela administração"
              description="Anexe um ou vários PDFs. Eles aparecem na aba Currículos do usuário."
              action={adminResumes.length > 0 ? <Badge variant="outline">{adminResumes.length}</Badge> : null}
            />
            <CardContent>
              <AdminResumeUploader candidateId={profile.id} files={adminResumes} locale={locale} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
