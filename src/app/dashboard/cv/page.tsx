import { FileText, History } from "lucide-react";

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

export default async function CvPage() {
  const user = await requireUser();
  const { t, locale } = await getI18n();
  const supabase = await createClient();

  const { data } = await supabase
    .from("resumes")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const resumes = (data ?? []) as Resume[];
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

  return (
    <div className="animate-fade-in">
      <PageHeader title={t("dashboard.cvTitle")} description={t("dashboard.cvSubtitle")} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader title={t("dashboard.cvCurrent")} />
            <CardContent>
              <ResumeUploader resume={currentInfo} />
              <p className="mt-4 text-xs leading-relaxed text-slate-500">{t("dashboard.cvTip")}</p>
            </CardContent>
          </Card>

          {!currentInfo && (
            <Alert variant="warning">{t("dashboard.cvEmptyBody")}</Alert>
          )}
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
                      <p className="truncate text-sm font-medium text-navy-900">
                        {resume.file_name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatBytes(resume.file_size)} ·{" "}
                        {t("dashboard.cvUploaded", {
                          date: formatDate(resume.created_at, locale),
                        })}
                      </p>
                      <a
                        href={`/api/resumes/${resume.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-block text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline"
                      >
                        {t("dashboard.cvView")}
                      </a>
                    </div>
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
