import { Briefcase, ChevronRight, Search } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireUser } from "@/lib/auth";
import {
  APPLICATION_STATUSES,
  isApplicationStatus,
  type ApplicationStatus,
} from "@/lib/constants";
import { formatDate } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type { ApplicationWithResume } from "@/types/db";

function readParam(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

function validDate(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const { t, locale } = await getI18n();
  const params = await searchParams;

  const q = readParam(params.q).trim();
  const rawStatus = readParam(params.status);
  const status = isApplicationStatus(rawStatus) ? rawStatus : "";
  const from = validDate(readParam(params.from));
  const to = validDate(readParam(params.to));
  const sort = readParam(params.sort) === "oldest" ? "oldest" : "newest";

  const supabase = await createClient();
  let query = supabase
    .from("applications")
    .select("*, resumes:resume_id(id, file_name, storage_path)")
    .eq("user_id", user.id);

  if (q) query = query.ilike("company_name", `%${q}%`);
  if (status) query = query.eq("status", status);
  if (from) query = query.gte("created_at", `${from}T00:00:00.000Z`);
  if (to) query = query.lte("created_at", `${to}T23:59:59.999Z`);

  const { data } = await query.order("created_at", { ascending: sort === "oldest" });
  const applications = (data ?? []) as unknown as ApplicationWithResume[];
  const hasFilters = Boolean(q || status || from || to);

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={t("applications.title")}
        description={t("applications.subtitle")}
        actions={
          <Badge variant="navy">
            {t("admin.applicationsCount", { count: applications.length })}
          </Badge>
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
              placeholder={t("applications.searchPlaceholder")}
              aria-label={t("applications.searchPlaceholder")}
              className="pl-9"
            />
          </div>

          <div className="md:col-span-2">
            <Select
              name="status"
              defaultValue={status}
              aria-label={t("applications.filterStatus")}
            >
              <option value="">{t("applications.allStatuses")}</option>
              {APPLICATION_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {t(`statuses.${item}`)}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-2">
            <Input
              type="date"
              name="from"
              defaultValue={from}
              aria-label={t("applications.filterDateFrom")}
            />
          </div>

          <div className="md:col-span-2">
            <Input
              type="date"
              name="to"
              defaultValue={to}
              aria-label={t("applications.filterDateTo")}
            />
          </div>

          <div className="md:col-span-2">
            <Select name="sort" defaultValue={sort} aria-label={t("applications.sort")}>
              <option value="newest">{t("applications.sortNewest")}</option>
              <option value="oldest">{t("applications.sortOldest")}</option>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:col-span-12">
            <Button type="submit" size="sm">
              {t("applications.applyFilters")}
            </Button>
            {hasFilters && (
              <Link
                href="/dashboard/applications"
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-navy-900"
              >
                {t("applications.clearFilters")}
              </Link>
            )}
          </div>
        </form>
      </Card>

      <div className="mt-6">
        {applications.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title={t("applications.emptyTitle")}
            description={
              hasFilters ? t("applications.emptyBody") : t("applications.emptyNoFilters")
            }
            action={
              hasFilters ? (
                <Link
                  href="/dashboard/applications"
                  className="text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  {t("applications.clearFilters")}
                </Link>
              ) : null
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <ul className="divide-y divide-slate-100">
              {applications.map((application) => (
                <li key={application.id}>
                  <Link
                    href={`/dashboard/applications/${application.id}`}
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
                        <span>
                          {t("applications.registeredOn")}{" "}
                          {formatDate(application.created_at, locale)}
                        </span>
                        {application.submitted_at && (
                          <span>
                            {t("applications.submittedOn")}{" "}
                            {formatDate(application.submitted_at, locale)}
                          </span>
                        )}
                        {application.resumes?.file_name && (
                          <span className="max-w-[220px] truncate">
                            {t("applications.resumeUsed")}: {application.resumes.file_name}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <StatusBadge
                        status={application.status as ApplicationStatus}
                        label={t(`statuses.${application.status}`)}
                      />
                      <ChevronRight className="size-4 text-slate-300" aria-hidden />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
