import {
  ArrowRight,
  Briefcase,
  CalendarCheck2,
  ClipboardCheck,
  Plus,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireAdmin } from "@/lib/auth";
import { CONSENT_TYPE_DATA_PROCESSING, type ApplicationStatus } from "@/lib/constants";
import { formatDate, formatNumber } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

interface MetricProfile {
  id: string;
  profile_status: string;
}

interface MetricApplication {
  id: string;
  user_id: string;
  company_name: string;
  job_position: string;
  status: ApplicationStatus;
  submitted_at: string | null;
  created_at: string;
  profiles: { full_name: string } | null;
}

export default async function AdminDashboardPage() {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const supabase = await createClient();

  const [profilesResult, rolesResult, applicationsResult, consentsResult] =
    await Promise.all([
      supabase.from("profiles").select("id, profile_status"),
      supabase.from("user_roles").select("user_id").eq("role", "admin"),
      supabase
        .from("applications")
        .select(
          "id, user_id, company_name, job_position, status, submitted_at, created_at, profiles:user_id(full_name)",
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("consents")
        .select("user_id")
        .eq("consent_type", CONSENT_TYPE_DATA_PROCESSING)
        .is("withdrawn_at", null),
    ]);

  const adminIds = new Set(
    ((rolesResult.data ?? []) as { user_id: string }[]).map((row) => row.user_id),
  );
  const profiles = ((profilesResult.data ?? []) as MetricProfile[]).filter(
    (profile) => !adminIds.has(profile.id),
  );
  const applications = (applicationsResult.data ?? []) as unknown as MetricApplication[];
  const activeConsentIds = new Set(
    ((consentsResult.data ?? []) as { user_id: string }[]).map((row) => row.user_id),
  );

  const activeCandidates = profiles.filter(
    (profile) =>
      profile.profile_status === "submitted" && activeConsentIds.has(profile.id),
  ).length;
  const pending = applications.filter(
    (item) => item.status === "pending_review" || item.status === "approved",
  );
  const interviews = applications.filter(
    (item) => item.status === "interview_scheduled",
  ).length;

  const pendingQueue = pending.slice(0, 7);
  const recent = applications.slice(0, 7);

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow={t("admin.role")}
        title={t("admin.dashboardTitle")}
        description={t("admin.dashboardSubtitle")}
        actions={
          <Link
            href="/admin/applications/new"
            className={buttonVariants({ variant: "primary", size: "sm" })}
          >
            <Plus className="size-3.5" aria-hidden />
            {t("admin.createApplication")}
          </Link>
        }
      />

      <div className="mt-6">
        <Alert variant="info">{t("admin.adminOnlyNote")}</Alert>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          icon={Users}
          label={t("admin.metrics.candidates")}
          value={formatNumber(profiles.length, locale)}
          hint={t("admin.candidatesSubtitle")}
          tone="navy"
        />
        <StatCard
          icon={UserCheck}
          label={t("admin.metrics.activeCandidates")}
          value={formatNumber(activeCandidates, locale)}
          hint={t("admin.activeHint")}
          tone="green"
        />
        <StatCard
          icon={Briefcase}
          label={t("admin.metrics.applications")}
          value={formatNumber(applications.length, locale)}
          hint={t("admin.recentSubtitle")}
          tone="blue"
        />
        <StatCard
          icon={ClipboardCheck}
          label={t("admin.metrics.pending")}
          value={formatNumber(pending.length, locale)}
          hint={t("admin.pendingSubtitle")}
          tone="amber"
        />
        <StatCard
          icon={CalendarCheck2}
          label={t("admin.metrics.interviews")}
          value={formatNumber(interviews, locale)}
          hint={t("dashboard.statsHint.interviews")}
          tone="violet"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title={t("admin.pendingTitle")}
            description={t("admin.pendingSubtitle")}
            action={
              <Link
                href="/admin/applications?status=pending_review"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
              >
                {t("common.viewAll")}
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            }
          />
          <CardContent className="p-0">
            {pendingQueue.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={ClipboardCheck}
                  title={t("admin.pendingEmpty")}
                  description={t("admin.pendingSubtitle")}
                />
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {pendingQueue.map((application) => (
                  <li key={application.id}>
                    <Link
                      href={`/admin/applications/${application.id}`}
                      className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-navy-900">
                          {application.company_name}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {application.job_position}
                          {application.profiles?.full_name
                            ? ` · ${application.profiles.full_name}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <StatusBadge
                          status={application.status}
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
            title={t("admin.recentTitle")}
            description={t("admin.recentSubtitle")}
            action={
              <Link
                href="/admin/applications"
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
                  title={t("admin.noApplicationsTitle")}
                  description={t("admin.noApplicationsBody")}
                />
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recent.map((application) => (
                  <li key={application.id}>
                    <Link
                      href={`/admin/applications/${application.id}`}
                      className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70"
                    >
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
                          status={application.status}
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
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card">
        <Badge variant="navy" className="gap-1.5">
          <ShieldCheck className="size-3" aria-hidden />
          {t("admin.role")}
        </Badge>
        <p className="text-xs leading-relaxed text-slate-500">{t("admin.approved")}</p>
        <Link
          href="/admin/candidates"
          className="ml-auto text-xs font-medium text-brand-600 hover:text-brand-700"
        >
          {t("admin.candidatesTitle")}
        </Link>
      </div>
    </div>
  );
}
