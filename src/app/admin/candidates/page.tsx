import { Search, Users } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireAdmin } from "@/lib/auth";
import {
  CONSENT_TYPE_DATA_PROCESSING,
  ENGLISH_LEVELS,
  type ApplicationStatus,
} from "@/lib/constants";
import { formatDate } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

interface CandidateProfile {
  id: string;
  full_name: string;
  email: string;
  location: string | null;
  english_level: string | null;
  profile_status: string;
  created_at: string;
}

interface CandidateProfessional {
  user_id: string;
  preferred_positions: string | null;
  preferred_industries: string | null;
}

interface CandidateApplication {
  user_id: string;
  status: ApplicationStatus;
  created_at: string;
}

function readParam(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

function safeTerm(value: string): string {
  return value.replace(/[(),*]/g, " ").trim();
}

export default async function AdminCandidatesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const params = await searchParams;
  const q = readParam(params.q).trim();
  const term = safeTerm(q);

  const supabase = await createClient();

  let profileQuery = supabase
    .from("profiles")
    .select(
      "id, full_name, email, location, english_level, profile_status, created_at",
    )
    .order("created_at", { ascending: false });

  if (term) {
    profileQuery = profileQuery.or(
      `full_name.ilike.%${term}%,email.ilike.%${term}%,location.ilike.%${term}%`,
    );
  }

  const [
    { data: profileRows },
    { data: roleRows },
    { data: professionalRows },
    { data: consentRows },
    { data: applicationRows },
  ] = await Promise.all([
    profileQuery,
    supabase.from("user_roles").select("user_id").eq("role", "admin"),
    supabase
      .from("professional_profiles")
      .select("user_id, preferred_positions, preferred_industries"),
    supabase
      .from("consents")
      .select("user_id")
      .eq("consent_type", CONSENT_TYPE_DATA_PROCESSING)
      .is("withdrawn_at", null),
    supabase
      .from("applications")
      .select("user_id, status, created_at")
      .order("created_at", { ascending: false }),
  ]);

  const adminIds = new Set(
    ((roleRows ?? []) as { user_id: string }[]).map((row) => row.user_id),
  );
  const profiles = ((profileRows ?? []) as CandidateProfile[]).filter(
    (profile) => !adminIds.has(profile.id),
  );

  const professionalByUser = new Map<string, CandidateProfessional>();
  for (const row of (professionalRows ?? []) as CandidateProfessional[]) {
    professionalByUser.set(row.user_id, row);
  }

  const consentIds = new Set(
    ((consentRows ?? []) as { user_id: string }[]).map((row) => row.user_id),
  );

  const applicationsByUser = new Map<string, CandidateApplication[]>();
  for (const row of (applicationRows ?? []) as CandidateApplication[]) {
    const list = applicationsByUser.get(row.user_id) ?? [];
    list.push(row);
    applicationsByUser.set(row.user_id, list);
  }

  function englishLabel(value: string | null): string {
    if (!value) return "";
    const option = ENGLISH_LEVELS.find((item) => item.value === value);
    return option ? t(option.labelKey) : value;
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow={t("admin.role")}
        title={t("admin.candidatesTitle")}
        description={t("admin.candidatesSubtitle")}
        actions={
          <Badge variant="navy">
            {t("admin.candidatesCount", { count: profiles.length })}
          </Badge>
        }
      />

      <Card className="mt-6 p-4">
        <form method="get" className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <Input
              type="search"
              name="q"
              defaultValue={q}
              placeholder={t("admin.searchCandidates")}
              aria-label={t("admin.searchCandidates")}
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button type="submit" size="sm">
              {t("common.search")}
            </Button>
            {q && (
              <Link
                href="/admin/candidates"
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-navy-900"
              >
                {t("admin.clearFilters")}
              </Link>
            )}
          </div>
        </form>
      </Card>

      <div className="mt-6">
        {profiles.length === 0 ? (
          <EmptyState
            icon={Users}
            title={t("admin.noCandidatesTitle")}
            description={t("admin.noCandidatesBody")}
            action={
              q ? (
                <Link
                  href="/admin/candidates"
                  className="text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  {t("admin.clearFilters")}
                </Link>
              ) : null
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-3 font-medium">{t("admin.table.name")}</th>
                    <th className="px-4 py-3 font-medium">
                      {t("admin.table.location")}
                    </th>
                    <th className="px-4 py-3 font-medium">{t("admin.table.areas")}</th>
                    <th className="px-4 py-3 font-medium">{t("admin.table.english")}</th>
                    <th className="px-4 py-3 font-medium">
                      {t("admin.table.profileStatus")}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t("admin.table.consent")}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t("admin.table.applications")}
                    </th>
                    <th className="px-5 py-3 text-right font-medium">
                      {t("admin.table.actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {profiles.map((profile) => {
                    const professional = professionalByUser.get(profile.id);
                    const areas =
                      professional?.preferred_positions ??
                      professional?.preferred_industries ??
                      "";
                    const hasConsent = consentIds.has(profile.id);
                    const apps = applicationsByUser.get(profile.id) ?? [];
                    const latest = apps[0];

                    return (
                      <tr
                        key={profile.id}
                        className="text-sm transition-colors hover:bg-slate-50/60"
                      >
                        <td className="px-5 py-3.5">
                          <Link
                            href={`/admin/candidates/${profile.id}`}
                            className="font-semibold text-navy-900 hover:text-brand-700"
                          >
                            {profile.full_name}
                          </Link>
                          <p className="mt-0.5 max-w-[220px] truncate text-xs text-slate-500">
                            {profile.email}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {t("admin.table.joined")}:{" "}
                            {formatDate(profile.created_at, locale)}
                          </p>
                        </td>
                        <td className="max-w-[160px] px-4 py-3.5 text-slate-600">
                          <span className="line-clamp-2">
                            {profile.location || t("common.notAvailable")}
                          </span>
                        </td>
                        <td className="max-w-[200px] px-4 py-3.5 text-slate-600">
                          <span className="line-clamp-2">
                            {areas || t("common.notAvailable")}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {englishLabel(profile.english_level) ||
                            t("common.notAvailable")}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge
                            variant={
                              profile.profile_status === "submitted"
                                ? "green"
                                : "amber"
                            }
                          >
                            {t(`options.profileStatus.${profile.profile_status}`)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={hasConsent ? "green" : "amber"}>
                            {hasConsent
                              ? t("admin.activeConsent")
                              : t("admin.noActiveConsent")}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-sm font-semibold text-navy-900">
                            {apps.length}
                          </p>
                          {latest && (
                            <div className="mt-1">
                              <StatusBadge
                                status={latest.status}
                                label={t(`statuses.${latest.status}`)}
                              />
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Link
                            href={`/admin/candidates/${profile.id}`}
                            className="text-xs font-medium text-brand-600 hover:text-brand-700"
                          >
                            {t("admin.viewProfile")}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
