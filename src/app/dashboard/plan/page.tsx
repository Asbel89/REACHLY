import { Inbox } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ProgressBar } from "@/components/ui/progress-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { SUBMITTED_STATUSES, type ApplicationStatus } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { getPlan, HUMAN_REVIEW_COPY, HUMAN_REVIEW_TITLE, STATUS_LABELS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

export default async function MyPlanPage() {
  const user = await requireUser();
  const { t, locale } = await getI18n();
  const supabase = await createClient();

  const { data: sub } = await supabase
    .from("candidate_subscriptions")
    .select("plan_id, status, payment_status, selected_at, activated_at, expires_at, applications_completed")
    .eq("candidate_id", user.id)
    .in("status", ["awaiting_activation", "active", "suspended", "expired", "cancelled"])
    .order("selected_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const planId = (sub?.plan_id as string | undefined) ?? null;
  const plan = planId ? getPlan(planId) : undefined;

  const { data: quota } = await supabase
    .from("application_quotas")
    .select("total_allowed, total_submitted, total_remaining, plan_id")
    .eq("candidate_id", user.id)
    .maybeSingle();

  const { data: cats } = await supabase
    .from("candidate_job_categories")
    .select("category")
    .eq("candidate_id", user.id)
    .order("category", { ascending: true });
  const categories = ((cats ?? []) as { category: string }[]).map((c) => c.category);

  const { data: appsData } = await supabase
    .from("applications")
    .select("id, company_name, job_position, status, submitted_at, created_at")
    .eq("user_id", user.id)
    .order("submitted_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  const applications = (appsData ?? []) as {
    id: string; company_name: string; job_position: string; status: ApplicationStatus; submitted_at: string | null; created_at: string;
  }[];

  const maxJobCategories = plan?.maxJobCategories ?? 0;
  const totalAllowed = (quota?.total_allowed as number | undefined) ?? plan?.maxApplications ?? 0;
  const totalSubmitted = (quota?.total_submitted as number | undefined) ?? applications.filter((a) => SUBMITTED_STATUSES.includes(a.status)).length;
  const totalRemaining = (quota?.total_remaining as number | undefined) ?? Math.max(totalAllowed - totalSubmitted, 0);
  const progress = totalAllowed > 0 ? Math.min(100, (totalSubmitted / totalAllowed) * 100) : 0;

  const activity = applications.filter((a) => SUBMITTED_STATUSES.includes(a.status));
  const responseFor = (s: ApplicationStatus) =>
    s === "response_received" ? "Response received" : s === "interview_scheduled" ? "Interview scheduled" : s === "rejected" ? "Rejected" : "—";

  return (
    <div className="animate-fade-in">
      <PageHeader title="My Plan" description="Your one-time package, job categories and application quota." />

      {/* My Plan */}
      <section className="mt-6">
        <Card>
          <CardHeader
            title={<span className="text-lg font-semibold text-navy-900">{plan?.name ?? "No plan selected"}</span>}
            action={<Badge variant={sub?.status === "active" ? "green" : "blue"}>{sub?.status ?? "not selected"}</Badge>}
          />
          <CardContent className="space-y-4">
            {!plan ? (
              <EmptyState icon={Inbox} title="No plan selected" description="Choose a one-time package to get started." />
            ) : (
              <>
                <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div><dt className="text-slate-500">Price</dt><dd className="font-semibold text-navy-900">€{plan.priceEur} one-time</dd></div>
                  <div><dt className="text-slate-500">Job categories</dt><dd className="font-semibold text-navy-900">{categories.length} / {maxJobCategories}</dd></div>
                  <div><dt className="text-slate-500">Total application allowance</dt><dd className="font-semibold text-navy-900">{totalAllowed}</dd></div>
                  <div><dt className="text-slate-500">Applications submitted</dt><dd className="font-semibold text-navy-900">{totalSubmitted} / {totalAllowed}</dd></div>
                  <div><dt className="text-slate-500">Applications remaining</dt><dd className="font-semibold text-navy-900">{totalRemaining}</dd></div>
                  <div><dt className="text-slate-500">Plan status</dt><dd className="font-semibold text-navy-900">{sub?.status ?? "—"}{sub?.payment_status ? ` · ${sub.payment_status}` : ""}</dd></div>
                  <div><dt className="text-slate-500">Quantidade comprada enviada</dt><dd className="font-semibold text-navy-900">{sub?.applications_completed ? "Sim" : "Não"}</dd></div>
                </dl>
                <div>
                  <div className="mb-1 flex justify-between text-xs text-slate-500"><span>Applications used</span><span>{totalSubmitted} / {totalAllowed}</span></div>
                  <ProgressBar value={progress} />
                </div>
                {categories.length > 0 ? (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-500">Selected job categories</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {categories.map((c) => <Badge key={c} variant="blue">{c}</Badge>)}
                    </div>
                  </div>
                ) : null}
              </>
            )}
            <div className="pt-2">
              <Link href="/pricing" className={buttonVariants({ variant: "secondary", size: "sm" })}>Manage plan</Link>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Human-reviewed notice */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-6">
        <h2 className="text-base font-semibold text-navy-900">{HUMAN_REVIEW_TITLE}</h2>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">{HUMAN_REVIEW_COPY}</p>
      </section>

      {/* Application Activity */}
      <section className="mt-6">
        <h2 className="mb-3 text-lg font-semibold text-navy-900">Application Activity</h2>
        <Card>
          <CardContent className="p-0">
            {activity.length === 0 ? (
              <div className="p-6"><EmptyState icon={Inbox} title="No activity yet" description="No applications submitted yet." /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Application submitted</th>
                      <th className="px-4 py-3">Company</th>
                      <th className="px-4 py-3">Job title</th>
                      <th className="px-4 py-3">Submission date</th>
                      <th className="px-4 py-3">Current status</th>
                      <th className="px-4 py-3">Recruiter response</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activity.map((a) => (
                      <tr key={a.id} className="border-b border-slate-100 last:border-0">
                        <td className="px-4 py-3 text-slate-600">{a.submitted_at ? formatDate(a.submitted_at, locale) : "—"}</td>
                        <td className="px-4 py-3 font-medium text-navy-900">{a.company_name}</td>
                        <td className="px-4 py-3 text-slate-600">{a.job_position}</td>
                        <td className="px-4 py-3 text-slate-600">{a.submitted_at ? formatDateTime(a.submitted_at, locale) : "—"}</td>
                        <td className="px-4 py-3"><StatusBadge status={a.status} label={STATUS_LABELS[a.status] ?? a.status} /></td>
                        <td className="px-4 py-3 text-slate-600">{responseFor(a.status)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
