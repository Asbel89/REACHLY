import { Download, FileText, History } from "lucide-react";

import { ResumeUploader } from "@/components/resume-uploader";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { formatBytes } from "@/lib/utils";
import type { Resume } from "@/types/db";
import type { ResumeInfo } from "@/types/onboarding";

interface AdminResumeFile {
  id: string;
  file_name: string;
  file_size: number;
  created_at: string;
  updated_at?: string;
}

interface CandidateApplicationFile {
  id: string;
  file_name: string;
  file_size: number;
  created_at: string;
  updated_at?: string;
}

interface DownloadableFile {
  key: string;
  file_name: string;
  file_size: number;
  created_at: string;
  href: string;
  source: string;
}

export default async function CvPage() {
  const user = await requireUser();
  const { t, locale } = await getI18n();
  const supabase = await createClient();

  const [resumeResult, adminResumeResult, applicationFileResult] = await Promise.all([
    supabase
      .from("resumes")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("user_resume_files")
      .select("id, file_name, file_size, created_at, updated_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("candidate_application_files")
      .select("id, file_name, file_size, created_at, updated_at")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const resumes = (resumeResult.data ?? []) as Resume[];
  const adminResumes = (adminResumeResult.data ?? []) as AdminResumeFile[];
  const applicationFile = applicationFileResult.data as CandidateApplicationFile | null;

  const current = resumes.find((resume) => resume.is_current) ?? null;
  const previous = resumes.filter((resume) => !resume.is_current);

  const currentInfo: ResumeInfo | null = current
    ? {
        id: current.id,
        fileName: current.file_name,
        fileSize: current.file_size,
        createdAt: current.created_at,
      }
    : null;

  const adminProvided: DownloadableFile[] = [
    ...adminResumes.map((resume) => ({
      key: `admin-${resume.id}`,
      file_name: resume.file_name,
      file_size: resume.file_size,
      created_at: resume.updated_at ?? resume.created_at,
      href: `/api/resume-files/${resume.id}`,
      source: "Administração",
    })),
    ...(applicationFile
      ? [
          {
            key: `application-file-${applicationFile.id}`,
            file_name: applicationFile.file_name,
            file_size: applicationFile.file_size,
            created_at: applicationFile.updated_at ?? applicationFile.created_at,
            href: "/api/application-file",
            source: "Administração",
          },
        ]
      : []),
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader title={t("dashboard.cvTitle")} description={t("dashboard.cvSubtitle")} />

      <div className="mt-6 space-y-6">
        <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
          <div className="space-y-4">
            <Card>
              <CardHeader title={t("dashboard.cvCurrent")} />
              <CardContent>
                <ResumeUploader resume={currentInfo} />
                <p className="mt-4 text-xs leading-relaxed text-slate-500">{t("dashboard.cvTip")}</p>
              </CardContent>
            </Card>

            {!currentInfo && <Alert variant="warning">{t("dashboard.cvEmptyBody")}</Alert>}
          </div>

          <Card>
            <CardHeader
              title={t("dashboard.previousFiles")}
              description={t("dashboard.previousFilesHint")}
            />
            <CardContent>
              {previous.length === 0 ? (
                <EmptyState
                  icon={History}
                  title={t("dashboard.noPreviousFiles")}
                  description={t("dashboard.previousFilesHint")}
                />
              ) : (
                <ul className="space-y-3">
                  {previous.map((resume) => (
                    <li
                      key={resume.id}
                      className="flex items-start gap-3 rounded-lg border border-slate-200 p-3"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                        <FileText className="size-4" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-navy-900">{resume.file_name}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatBytes(resume.file_size)} ·{" "}
                          {t("dashboard.cvUploaded", {
                            date: formatDate(resume.created_at, locale),
                          })}
                        </p>
                        <a
                          href={`/api/resumes/${resume.id}`}
                          download
                          className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline"
                        >
                          <Download className="size-3.5" aria-hidden />
                          {t("dashboard.cvDownload")}
                        </a>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader
            title={t("dashboard.adminProvidedTitle")}
            description={t("dashboard.adminProvidedHint")}
          />
          <CardContent>
            {adminProvided.length === 0 ? (
              <EmptyState
                icon={FileText}
                title={t("dashboard.noAdminProvided")}
                description={t("dashboard.adminProvidedHint")}
              />
            ) : (
              <ul className="space-y-3">
                {adminProvided.map((resume) => (
                  <li
                    key={resume.key}
                    className="flex items-start gap-3 rounded-lg border border-slate-200 p-4"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                      <FileText className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-navy-900">{resume.file_name}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatBytes(resume.file_size)} · {formatDate(resume.created_at, locale)} · {resume.source}
                      </p>
                    </div>
                    <a
                      href={resume.href}
                      download
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-navy-900 hover:bg-slate-50"
                    >
                      <Download className="size-3.5" aria-hidden />
                      <span className="hidden sm:inline">{t("dashboard.cvDownload")}</span>
                      <span className="sr-only sm:hidden">{t("dashboard.cvDownload")}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
