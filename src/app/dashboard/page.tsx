import {
  ArrowRight,
  Briefcase,
  Building2,
  CalendarCheck2,
  FileText,
  Inbox,
  Send,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { getMyProfile, requireUser } from "@/lib/auth";
import { STATUS_DOTS, type ApplicationStatus } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type { Application, ApplicationHistoryEntry } from "@/types/db";

interface OverviewApplication
  extends Pick<
    Application,
    "id" | "company_name" | "job_position" | "status" | "created_at" | "submitted_at"
  > {}

interface OverviewHistory extends ApplicationHistoryEntry {
  applications:
    | { id: string; company_name: string; job_position: string }
    | null;
}

export default async function DashboardOverviewPage() {
  const user = await requireUser();
  const profile = await getMyProfile();
  if (!profile) redirect("/onboarding");

  const { t, locale } = await getI18n();
  const supabase = await createClient();

  const [applicationsResult, quotaResult, historyResult] = await Promise.all([
    supabase
      .from("applications")
      .select("id, company_name, job_position, status, created_at, submitted_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("application_quotas")
      .select("total_allowed, total_submitted, total_remaining")
      .eq("candidate_id", user.id)
      .maybeSingle(),
    supabase
      .from("application_history")
      .select(
        "id, application_id, previous_status, new_status, description, created_by, created_at, applications:application_id(id, company_name, job_position)",
      )
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const applications = (applicationsResult.data ?? []) as unknown as OverviewApplication[];
  const history = (historyResult.data ?? []) as unknown as OverviewHistory[];
  const quota = quotaResult.data as { total_allowed?: number; total_submitted?: number; total_remaining?: number } | null;

  const submittedFromRows = applications.filter((item) => item.submitted_at !== null).length;
  const quotaTotalSubmitted = quota?.total_submitted;
  const totalApplications = Math.max(applications.length, quotaTotalSubmitted ?? 0);
  const cvsDistributed = quotaTotalSubmitted ?? submittedFromRows;
  const responses = applications.filter(
    (item) => item.status === "response_received" || item.status === "interview_scheduled",
  ).length;
  const interviews = applications.filter(
    (item) => item.status === "interview_scheduled",
  ).length;

  const recent = applications.slice(0, 5);
  const firstName = profile.full_name.trim().split(/\s+/)[0] || profile.full_name;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow={t("dashboard.welcomeBack")}
        title={t("dashboard.greeting", { name: firstName })}
        description={t("dashboard.overviewSubtitle")}
      />

      <div className="mt-6">
        <Alert variant="success" title={t("dashboard.submittedBannerTitle")}>
          {t("dashboard.submittedBannerBody")}
        </Alert>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Briefcase}
          label={t("dashboard.stats.totalApplications")}
          value={totalApplications}
          hint={t("dashboard.statsHint.totalApplications")}
          tone="navy"
        />
        <StatCard
          icon={Send}
          label={t("dashboard.stats.cvsDistributed")}
          value={cvsDistributed}
          hint={t("dashboard.statsHint.cvsDistributed")}
          tone="blue"
        />
        <StatCard
          icon={Inbox}
          label={t("dashboard.stats.responses")}
          value={responses}
          hint={t("dashboard.statsHint.responses")}
          tone="violet"
        />
        <StatCard
          icon={CalendarCheck2}
          label={t("dashboard.stats.interviews")}
          value={interviews}
          hint={t("dashboard.statsHint.interviews")}
          tone="green"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader
            title={t("dashboard.recentApplications")}
            description={t("dashboard.recentApplicationsSubtitle")}
            action={
              <Link
                href="/dashboard/applications"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
              >
                {t("common.viewAll")}
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            }
          />
          <CardContent className="p-0">
            {recent.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={Briefcase}
                  title={t("dashboard.noApplicationsTitle")}
                  description={t("dashboard.noApplicationsBody")}
                />
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recent.map((application) => (
                  <li key={application.id}>
                    <Link
                      href={`/dashboard/applications/${application.id}`}
                      className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-slate-100">
                        <Building2 className="size-4" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-navy-900">
                          {application.company_name}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {application.job_position}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <StatusBadge
                          status={application.status as ApplicationStatus}
                          label={t(`statuses.${application.status}`)}
                        />
                        <span className="text-[11px] text-slate-400">
                          {formatDate(application.created_at, locale)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title={t("dashboard.activity")}
            description={t("dashboard.activitySubtitle")}
          />
          <CardContent>
            {history.length === 0 ? (
              <EmptyState
                icon={FileText}
                title={t("dashboard.noActivityTitle")}
                description={t("dashboard.noActivityBody")}
              />
            ) : (
              <ol className="relative space-y-4">
                {history.map((entry, index) => {
                  const status = entry.new_status as ApplicationStatus;
                  return (
                    <li key={entry.id} className="relative flex gap-3">
                      {index < history.length - 1 && (
                        <span
                          className="absolute left-[5px] top-4 h-[calc(100%+8px)] w-px bg-slate-200"
                          aria-hidden
                        />
                      )}
                      <span
                        className={`relative mt-1.5 size-2.5 shrink-0 rounded-full ring-4 ring-white ${
                          STATUS_DOTS[status] ?? "bg-slate-300"
                        }`}
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={status} label={t(`statuses.${status}`)} />
                          {entry.applications && (
                            <Link
                              href={`/dashboard/applications/${entry.application_id}`}
                              className="truncate text-xs font-medium text-navy-700 hover:underline"
                            >
                              {entry.applications.company_name}
                            </Link>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500">
                          {entry.description ?? t(`statusHelp.${status}`)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {formatDateTime(entry.created_at, locale)}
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

      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card">
        <Badge variant="navy" className="gap-1.5">
          <FileText className="size-3" aria-hidden />
          {t("onboarding.consentStatus")}
        </Badge>
        <p className="text-xs leading-relaxed text-slate-500">
          {t("dashboard.consentSection")}:{" "}
          {t("onboarding.consentHint")}
        </p>
        <Link
          href="/dashboard/settings"
          className="ml-auto text-xs font-medium text-brand-600 hover:text-brand-700"
        >
          {t("dashboard.manageConsent")}
        </Link>
      </div>

      {/* My Plan */}
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-navy-900">My Plan</h2>
          <Link href="/dashboard/plan" className="text-xs font-medium text-brand-600 hover:text-brand-700">View details</Link>
        </div>
        <p className="mt-1 text-sm text-slate-500">Your one-time package, job categories and application quota.</p>
        <Link href="/dashboard/plan" className="mt-3 inline-flex text-xs font-medium text-brand-600 hover:text-brand-700">My Plan →</Link>
      </section>

      {/* Human-reviewed notice */}
      <section className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-5">
        <h2 className="text-sm font-semibold text-navy-900">Every application is reviewed by a real person.</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
          At REACHLY, applications are not sent blindly or through automated mass submissions. Each application is manually reviewed by our team before being submitted to real recruiters and companies. Purchasing a plan does not guarantee job offers, interviews or responses from employers.
        </p>
      </section>
    </div>
  );
}
