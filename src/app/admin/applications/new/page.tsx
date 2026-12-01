import { ArrowLeft, UserCheck, Users } from "lucide-react";
import Link from "next/link";

import {
  CreateApplicationForm,
  type CandidateOption,
} from "@/components/admin/create-application-form";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireAdmin } from "@/lib/auth";
import { CONSENT_TYPE_DATA_PROCESSING } from "@/lib/constants";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

interface CandidateRow {
  id: string;
  full_name: string;
  email: string;
  profile_status: string;
}

interface ResumeRow {
  id: string;
  user_id: string;
  file_name: string;
  is_current: boolean;
  created_at: string;
}

export default async function NewAdminApplicationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { t } = await getI18n();
  const params = await searchParams;
  const preselect =
    typeof params.candidate === "string" ? params.candidate.trim() : "";

  const supabase = await createClient();

  const [{ data: profileRows }, { data: roleRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, profile_status")
      .eq("profile_status", "submitted")
      .order("full_name", { ascending: true }),
    supabase.from("user_roles").select("user_id").eq("role", "admin"),
  ]);

  const adminIds = new Set(
    ((roleRows ?? []) as { user_id: string }[]).map((row) => row.user_id),
  );
  const submitted = ((profileRows ?? []) as CandidateRow[]).filter(
    (profile) => !adminIds.has(profile.id),
  );

  let eligible: CandidateRow[] = [];
  let resumes: ResumeRow[] = [];

  if (submitted.length > 0) {
    const ids = submitted.map((profile) => profile.id);
    const [consentResult, resumeResult] = await Promise.all([
      supabase
        .from("consents")
        .select("user_id")
        .eq("consent_type", CONSENT_TYPE_DATA_PROCESSING)
        .is("withdrawn_at", null)
        .in("user_id", ids),
      supabase
        .from("resumes")
        .select("id, user_id, file_name, is_current, created_at")
        .in("user_id", ids)
        .order("created_at", { ascending: false }),
    ]);

    const consentIds = new Set(
      ((consentResult.data ?? []) as { user_id: string }[]).map((row) => row.user_id),
    );
    eligible = submitted.filter((profile) => consentIds.has(profile.id));
    resumes = (resumeResult.data ?? []) as ResumeRow[];
  }

  const candidates: CandidateOption[] = eligible.map((profile) => ({
    id: profile.id,
    fullName: profile.full_name,
    email: profile.email,
    resumes: resumes
      .filter((resume) => resume.user_id === profile.id)
      .map((resume) => ({
        id: resume.id,
        fileName: resume.file_name,
        isCurrent: resume.is_current,
        createdAt: resume.created_at,
      })),
  }));

  return (
    <div className="animate-fade-in">
      <Link
        href="/admin/applications"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-navy-900"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        {t("admin.backToApplications")}
      </Link>

      <PageHeader
        className="mt-4"
        eyebrow={t("admin.role")}
        title={t("admin.createTitle")}
        description={t("admin.createSubtitle")}
      />

      {eligible.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={Users}
            title={t("admin.createNoCandidatesTitle")}
            description={t("admin.createNoCandidatesBody")}
            action={
              <Link
                href="/admin/candidates"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                {t("admin.nav.candidates")}
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
          <Card>
            <CardContent>
              <CreateApplicationForm
                candidates={candidates}
                initialCandidateId={preselect}
              />
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <UserCheck className="size-4" aria-hidden />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-navy-900">
                      {t("admin.activeHint")}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-500">
                      {t("admin.candidateHint")}
                    </p>
                  </div>
                </div>
                <Alert variant="info">{t("admin.approveHint")}</Alert>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-3">
                <h2 className="text-sm font-semibold text-navy-900">
                  {t("admin.candidateDetails")}
                </h2>
                <ul className="space-y-2 text-sm text-slate-600">
                  <li>{t("admin.candidatePersonal")}</li>
                  <li>{t("admin.candidateProfessional")}</li>
                  <li>{t("admin.candidatePreferences")}</li>
                </ul>
                <p className="text-xs leading-relaxed text-slate-500">
                  {t("admin.candidateHint")}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
