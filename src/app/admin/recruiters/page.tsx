import { Building2, Search } from "lucide-react";
import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireAdmin } from "@/lib/auth";
import type { ApplicationStatus } from "@/lib/constants";
import { formatDate, formatNumber } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

interface RecruiterApplicationRow {
  company_name: string;
  job_position: string;
  application_method: string;
  status: ApplicationStatus;
  created_at: string;
  profiles: { full_name: string } | null;
}

interface CompanyGroup {
  name: string;
  count: number;
  positions: Set<string>;
  channels: Set<string>;
  candidates: Set<string>;
  latestAt: string;
  latestStatus: ApplicationStatus;
}

function readParam(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

export default async function AdminRecruitersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const params = await searchParams;
  const q = readParam(params.q).trim().toLowerCase();

  const supabase = await createClient();
  const { data } = await supabase
    .from("applications")
    .select(
      "company_name, job_position, application_method, status, created_at, profiles:user_id(full_name)",
    )
    .order("created_at", { ascending: false });

  const rows = (data ?? []) as unknown as RecruiterApplicationRow[];
  const groups = new Map<string, CompanyGroup>();

  for (const row of rows) {
    const name = row.company_name?.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const existing = groups.get(key);

    if (existing) {
      existing.count += 1;
      if (row.job_position) existing.positions.add(row.job_position);
      if (row.application_method) existing.channels.add(row.application_method);
      if (row.profiles?.full_name) existing.candidates.add(row.profiles.full_name);
      if (new Date(row.created_at) > new Date(existing.latestAt)) {
        existing.latestAt = row.created_at;
        existing.latestStatus = row.status;
      }
    } else {
      groups.set(key, {
        name,
        count: 1,
        positions: new Set(row.job_position ? [row.job_position] : []),
        channels: new Set(row.application_method ? [row.application_method] : []),
        candidates: new Set(row.profiles?.full_name ? [row.profiles.full_name] : []),
        latestAt: row.created_at,
        latestStatus: row.status,
      });
    }
  }

  const companies = Array.from(groups.values())
    .filter((company) => (q ? company.name.toLowerCase().includes(q) : true))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return new Date(b.latestAt).getTime() - new Date(a.latestAt).getTime();
    });

  const totalChannels = new Set(
    companies.flatMap((company) => Array.from(company.channels)),
  ).size;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow={t("admin.role")}
        title={t("admin.recruitersTitle")}
        description={t("admin.recruitersSubtitle")}
        actions={
          <>
            <Badge variant="navy">
              {t("admin.companiesCount", { count: companies.length })}
            </Badge>
            <Badge variant="outline">
              {t("admin.channels")}: {formatNumber(totalChannels, locale)}
            </Badge>
          </>
        }
      />

      <div className="mt-6">
        <Alert variant="info">{t("admin.recruitersHint")}</Alert>
      </div>

      <Card className="mt-4 p-4">
        <form method="get" className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <Input
              type="search"
              name="q"
              defaultValue={readParam(params.q)}
              placeholder={t("admin.searchRecruiters")}
              aria-label={t("admin.searchRecruiters")}
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button type="submit" size="sm">
              {t("common.search")}
            </Button>
            {q && (
              <Link
                href="/admin/recruiters"
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-navy-900"
              >
                {t("admin.clearFilters")}
              </Link>
            )}
          </div>
        </form>
      </Card>

      <div className="mt-6">
        {companies.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={t("admin.noRecruitersTitle")}
            description={t("admin.noRecruitersBody")}
            action={
              q ? (
                <Link
                  href="/admin/recruiters"
                  className="text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  {t("admin.clearFilters")}
                </Link>
              ) : (
                <Link
                  href="/admin/applications/new"
                  className="text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  {t("admin.createApplication")}
                </Link>
              )
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-3 font-medium">{t("admin.company")}</th>
                    <th className="px-4 py-3 font-medium">
                      {t("admin.table.applications")}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t("admin.table.candidate")}
                    </th>
                    <th className="px-4 py-3 font-medium">{t("admin.channels")}</th>
                    <th className="px-5 py-3 font-medium">
                      {t("admin.table.lastApplication")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {companies.map((company) => (
                    <tr key={company.name} className="text-sm">
                      <td className="px-5 py-4 align-top">
                        <p className="font-semibold text-navy-900">{company.name}</p>
                        {company.positions.size > 0 && (
                          <p className="mt-0.5 max-w-[260px] truncate text-xs text-slate-500">
                            {Array.from(company.positions).join(" · ")}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4 align-top">
                        <span className="text-sm font-semibold text-navy-900">
                          {formatNumber(company.count, locale)}
                        </span>
                      </td>
                      <td className="px-4 py-4 align-top text-slate-600">
                        <span className="block max-w-[200px] truncate">
                          {company.candidates.size > 0
                            ? Array.from(company.candidates).join(", ")
                            : t("common.notAvailable")}
                        </span>
                      </td>
                      <td className="px-4 py-4 align-top">
                        {company.channels.size === 0 ? (
                          <span className="text-xs text-slate-400">
                            {t("common.notAvailable")}
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {Array.from(company.channels).map((channel) => (
                              <Badge key={channel} variant="outline">
                                {channel}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4 align-top">
                        <div className="flex flex-col gap-1.5">
                          <StatusBadge
                            status={company.latestStatus}
                            label={t(`statuses.${company.latestStatus}`)}
                          />
                          <span className="text-[11px] text-slate-400">
                            {formatDate(company.latestAt, locale)}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
