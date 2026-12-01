import { Briefcase, ChevronRight, Plus, Search } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireAdmin } from "@/lib/auth";
import {
  APPLICATION_STATUSES,
  isApplicationStatus,
  type ApplicationStatus,
} from "@/lib/constants";
import { formatDate } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type { ApplicationWithProfile } from "@/types/db";

function readParam(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

function validDate(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

function safeTerm(value: string): string {
  return value.replace(/[(),*]/g, " ").trim();
}

export default async function AdminApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const params = await searchParams;

  const q = readParam(params.q).trim();
  const term = safeTerm(q);
  const rawStatus = readParam(params.status);
  const status = isApplicationStatus(rawStatus) ? rawStatus : "";
  const candidateId = readParam(params.candidate).trim();
  const from = validDate(readParam(params.from));
  const to = validDate(readParam(params.to));
  const sort = readParam(params.sort) === "oldest" ? "oldest" : "newest";

  const supabase = await createClient();

  const [{ data: profileRows }, { data: matchingRows }] = await Promise.all([
    supabase.from("profiles").select("id, full_name").order("full_name", { ascending: true }),
    term
      ? supabase
          .from("profiles")
          .select("id")
          .ilike("full_name", `%${term}%`)
          .limit(50)
      : Promise.resolve({ data: [] as { id: string }[] }),
  ]);

  const candidates = (profileRows ?? []) as { id: string; full_name: string }[];
  const matchingIds = ((matchingRows ?? []) as { id: string }[]).map((row) => row.id);

  let query = supabase
    .from("applications")
    .select(
      "*, profiles:user_id(id, full_name, email), resumes:resume_id(id, file_name, storage_path)",
    );

  if (term) {
    const filters = [
      `company_name.ilike.%${term}%`,
      `job_position.ilike.%${term}%`,
    ];
    if (matchingIds.length > 0) {
      filters.push(`user_id.in.(${matchingIds.join(",")})`);
    }
    query = query.or(filters.join(","));
  }
  if (status) query = query.eq("status", status);
  if (candidateId) query = query.eq("user_id", candidateId);
  if (from) query = query.gte("created_at", `${from}T00:00:00.000Z`);
  if (to) query = query.lte("created_at", `${to}T23:59:59.999Z`);

  const { data } = await query.order("created_at", { ascending: sort === "oldest" });
  const applications = (data ?? []) as unknown as ApplicationWithProfile[];
  const hasFilters = Boolean(q || status || candidateId || from || to);

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow={t("admin.role")}
        title={t("admin.applicationsTitle")}
        description={t("admin.applicationsSubtitle")}
        actions={
          <>
            <Badge variant="navy">
              {t("admin.applicationsCount", { count: applications.length })}
            </Badge>
            <Link
              href="/admin/applications/new"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              <Plus className="size-3.5" aria-hidden />
              {t("admin.createApplication")}
            </Link>
          </>
        }
      />

      <Card className="mt-6 p-4">
        <form method="get" className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <Input
              type="search"
              name="q"
              defaultValue={q}
              placeholder={t("admin.searchApplications")}
              aria-label={t("admin.searchApplications")}
              className="pl-9"
            />
          </div>

          <div className="md:col-span-3">
            <Select
              name="status"
              defaultValue={status}
              aria-label={t("admin.filterStatus")}
            >
              <option value="">{t("admin.allStatuses")}</option>
              {APPLICATION_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {t(`statuses.${item}`)}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-3">
            <Select
              name="candidate"
              defaultValue={candidateId}
              aria-label={t("admin.filterCandidate")}
            >
              <option value="">{t("admin.allCandidates")}</option>
              {candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.full_name}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select name="sort" defaultValue={sort} aria-label={t("applications.sort")}>
              <option value="newest">{t("admin.sortNewest")}</option>
              <option value="oldest">{t("admin.sortOldest")}</option>
            </Select>
          </div>

          <div className="md:col-span-3">
            <Input
              type="date"
              name="from"
              defaultValue={from}
              aria-label={t("applications.filterDateFrom")}
            />
          </div>

          <div className="md:col-span-3">
            <Input
              type="date"
              name="to"
              defaultValue={to}
              aria-label={t("applications.filterDateTo")}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 md:col-span-6 md:justify-end">
            <Button type="submit" size="sm">
              {t("admin.applyFilters")}
            </Button>
            {hasFilters && (
              <Link
                href="/admin/applications"
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-navy-900"
              >
                {t("admin.clearFilters")}
              </Link>
            )}
          </div>
        </form>
      </Card>

      <div className="mt-6">
        {applications.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title={t("admin.noApplicationsTitle")}
            description={
              hasFilters ? t("admin.emptyFilters") : t("admin.noApplicationsBody")
            }
            action={
              hasFilters ? (
                <Link
                  href="/admin/applications"
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                  {t("admin.clearFilters")}
                </Link>
              ) : (
                <Link
                  href="/admin/applications/new"
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                >
                  <Plus className="size-3.5" aria-hidden />
                  {t("admin.createApplication")}
                </Link>
              )
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <ul className="divide-y divide-slate-100">
              {applications.map((application) => {
                const appStatus = application.status as ApplicationStatus;
                return (
                  <li key={application.id}>
                    <Link
                      href={`/admin/applications/${application.id}`}
                      className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy-900">
                          {application.company_name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {application.job_position}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                          <span className="truncate">
                            {application.profiles?.full_name ?? t("common.notAvailable")}
                          </span>
                          {application.profiles?.email && (
                            <span className="truncate">{application.profiles.email}</span>
                          )}
                          <span>
                            {t("admin.registeredOn")}{" "}
                            {formatDate(application.created_at, locale)}
                          </span>
                          {application.submitted_at && (
                            <span>
                              {t("admin.submittedOn")}{" "}
                              {formatDate(application.submitted_at, locale)}
                            </span>
                          )}
                          {application.application_method && (
                            <span className="max-w-[220px] truncate">
                              {application.application_method}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <StatusBadge
                          status={appStatus}
                          label={t(`statuses.${appStatus}`)}
                        />
                        <ChevronRight className="size-4 text-slate-300" aria-hidden />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
