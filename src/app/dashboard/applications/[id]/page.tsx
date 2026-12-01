import { ArrowLeft, Building2, FileText, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { WithdrawApplicationButton } from "@/components/applications/withdraw-button";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { DetailItem, DetailList } from "@/components/ui/detail-list";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireUser } from "@/lib/auth";
import {
  STATUS_DOTS,
  WITHDRAWABLE_STATUSES,
  type ApplicationStatus,
} from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type {
  ApplicationHistoryEntry,
  ApplicationWithResume,
} from "@/types/db";

const NOTICE_BY_STATUS: Record<
  ApplicationStatus,
  { key: string; variant: "info" | "success" | "warning" | "error" }
> = {
  pending_review: { key: "applications.pendingNotice", variant: "warning" },
  approved: { key: "applications.approvedNotice", variant: "info" },
  submitted: { key: "applications.submittedNotice", variant: "info" },
  viewed_confirmed: { key: "applications.viewedNotice", variant: "info" },
  response_received: { key: "applications.responseNotice", variant: "success" },
  interview_scheduled: { key: "applications.interviewNotice", variant: "success" },
  rejected: { key: "applications.rejectedNotice", variant: "warning" },
  withdrawn: { key: "applications.withdrawnNotice", variant: "info" },
};

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { t, locale } = await getI18n();
  const { id } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from("applications")
    .select("*, resumes:resume_id(id, file_name, storage_path)")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!data) {
    return (
      <div className="animate-fade-in">
        <Link
          href="/dashboard/applications"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-navy-900"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          {t("applications.backToList")}
        </Link>
        <div className="mt-6">
          <EmptyState
            icon={Building2}
            title={t("applications.notFoundTitle")}
            description={t("applications.notFoundBody")}
            action={
              <Link
                href="/dashboard/applications"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                {t("applications.backToList")}
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const application = data as unknown as ApplicationWithResume;
  const status = application.status as ApplicationStatus;

  const { data: historyData } = await supabase
    .from("application_history")
    .select("*")
    .eq("application_id", application.id)
    .order("created_at", { ascending: true });

  const history = (historyData ?? []) as ApplicationHistoryEntry[];
  const notice = NOTICE_BY_STATUS[status] ?? NOTICE_BY_STATUS.pending_review;
  const canWithdraw = WITHDRAWABLE_STATUSES.includes(status);

  return (
    <div className="animate-fade-in">
      <Link
        href="/dashboard/applications"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-navy-900"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        {t("applications.backToList")}
      </Link>

      <PageHeader
        className="mt-4"
        title={application.company_name}
        description={application.job_position}
        actions={
          <>
            <StatusBadge status={status} label={t(`statuses.${status}`)} />
            <WithdrawApplicationButton
              applicationId={application.id}
              canWithdraw={canWithdraw}
            />
          </>
        }
      />

      <div className="mt-5">
        <Alert variant={notice.variant}>{t(notice.key)}</Alert>
        {!canWithdraw && status === "withdrawn" && (
          <p className="mt-2 text-xs text-slate-400">{t("applications.cannotWithdraw")}</p>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader title={t("applications.detailsTitle")} />
            <CardContent>
              <DetailList>
                <DetailItem
                  label={t("applications.company")}
                  value={application.company_name}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("applications.position")}
                  value={application.job_position}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("applications.method")}
                  value={application.application_method}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("applications.contactChannel")}
                  value={application.application_email}
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("applications.registeredOn")}
                  value={formatDate(application.created_at, locale)}
                  notProvided={t("applications.dateUnknown")}
                />
                <DetailItem
                  label={t("applications.submittedOn")}
                  value={
                    application.submitted_at
                      ? formatDate(application.submitted_at, locale)
                      : t("applications.notSubmitted")
                  }
                  notProvided={t("applications.notSubmitted")}
                />
                <DetailItem
                  label={t("applications.currentStatus")}
                  value={
                    <StatusBadge
                      status={status}
                      label={t(`statuses.${status}`)}
                    />
                  }
                  wide
                  notProvided={t("common.notAvailable")}
                />
                <DetailItem
                  label={t("applications.description")}
                  value={application.job_description}
                  wide
                  notProvided={t("applications.noDescription")}
                />
                <DetailItem
                  label={t("applications.message")}
                  value={application.application_message}
                  wide
                  notProvided={t("applications.noMessage")}
                />
              </DetailList>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title={t("applications.timelineTitle")} />
            <CardContent>
              {history.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title={t("applications.noHistory")}
                  description={t("applications.filterHint")}
                />
              ) : (
                <ol className="relative space-y-5">
                  {history.map((entry, index) => {
                    const newStatus = entry.new_status as ApplicationStatus;
                    const previousStatus = entry.previous_status as ApplicationStatus | null;
                    return (
                      <li key={entry.id} className="relative flex gap-3">
                        {index < history.length - 1 && (
                          <span
                            className="absolute left-[5px] top-4 h-[calc(100%+10px)] w-px bg-slate-200"
                            aria-hidden
                          />
                        )}
                        <span
                          className={`relative mt-1.5 size-2.5 shrink-0 rounded-full ring-4 ring-white ${
                            STATUS_DOTS[newStatus] ?? "bg-slate-300"
                          }`}
                          aria-hidden
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {previousStatus && (
                              <>
                                <StatusBadge
                                  status={previousStatus}
                                  label={t(`statuses.${previousStatus}`)}
                                  className="opacity-60"
                                />
                                <span className="text-xs text-slate-400" aria-hidden>
                                  →
                                </span>
                              </>
                            )}
                            <StatusBadge
                              status={newStatus}
                              label={t(`statuses.${newStatus}`)}
                            />
                          </div>
                          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                            {entry.description ?? t(`statusHelp.${newStatus}`)}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {formatDateTime(entry.created_at, locale)} ·{" "}
                            {t("applications.historyBy")}{" "}
                            {entry.created_by === user.id
                              ? t("applications.historyYou")
                              : t("applications.historySystem")}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t("applications.resumeUsed")} />
            <CardContent>
              {application.resumes ? (
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                    <FileText className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-navy-900">
                      {application.resumes.file_name}
                    </p>
                    <a
                      href={`/api/resumes/${application.resumes.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-block text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline"
                    >
                      {t("dashboard.cvView")}
                    </a>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500">{t("applications.noResume")}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title={t("landing.visibilityTitle")} />
            <CardContent>
              <ul className="space-y-3">
                {[
                  t("landing.processPoints.one"),
                  t("landing.processPoints.two"),
                  t("landing.processPoints.three"),
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2 text-sm text-slate-600">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
                    {point}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
