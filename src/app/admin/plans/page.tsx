import { Briefcase, CreditCard, Inbox, Package, Users } from "lucide-react";
import Link from "next/link";

import { adminAdjustQuotaFormAction, adminSetApplicationsCompletedFormAction, adminSetCandidatePlanFormAction, adminSetPackageStatusByOsFormAction, adminSetPackageStatusFormAction } from "@/actions/admin-plans";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { requireAdmin } from "@/lib/auth";
import { SUBMITTED_STATUSES, type ApplicationStatus } from "@/lib/constants";
import { getI18n } from "@/lib/i18n/server";
import { getPlan, isPlanId, PLANS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

interface SubRow { id: string; candidate_id: string; plan_id: string; status: string; selected_at: string; payment_status: string; applications_completed?: boolean }
interface QuotaRow { candidate_id: string; total_allowed: number; total_submitted: number; total_remaining: number }
interface ProfRow { id: string; full_name: string; email: string; os_number?: string | null }

export default async function AdminPlansPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  await requireAdmin();
  await getI18n();
  const supabase = await createClient();
  const params = await searchParams;
  const planFilter = params.plan && isPlanId(params.plan) ? params.plan : "";

  const [{ data: profiles }, { data: subs }, { data: quotas }, { data: apps }, { data: cats }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, os_number").eq("profile_status", "submitted"),
    supabase.from("candidate_subscriptions").select("id, candidate_id, plan_id, status, selected_at, payment_status, applications_completed").order("selected_at", { ascending: false }),
    supabase.from("application_quotas").select("candidate_id, total_allowed, total_submitted, total_remaining"),
    supabase.from("applications").select("user_id, status"),
    supabase.from("candidate_job_categories").select("candidate_id, category"),
  ]);

  const profileRows = (profiles ?? []) as ProfRow[];
  const subRows = (subs ?? []) as SubRow[];
  const quotaRows = (quotas ?? []) as QuotaRow[];
  const appRows = (apps ?? []) as { user_id: string; status: ApplicationStatus }[];
  const catRows = (cats ?? []) as { candidate_id: string; category: string }[];

  // latest open subscription per candidate
  const subByCandidate = new Map<string, SubRow>();
  for (const s of subRows) {
    if (!["awaiting_activation", "active", "suspended"].includes(s.status)) continue;
    if (!subByCandidate.has(s.candidate_id)) subByCandidate.set(s.candidate_id, s);
  }
  const quotaByCandidate = new Map<string, QuotaRow>(quotaRows.map((q) => [q.candidate_id, q]));
  const catsByCandidate = new Map<string, string[]>();
  for (const c of catRows) {
    const arr = catsByCandidate.get(c.candidate_id) ?? [];
    arr.push(c.category);
    catsByCandidate.set(c.candidate_id, arr);
  }

  const submittedCount = appRows.filter((a) => SUBMITTED_STATUSES.includes(a.status)).length;
  const awaitingReview = appRows.filter((a) => a.status === "pending_review").length;
  const countByPlan = (id: string) => [...subByCandidate.values()].filter((s) => s.plan_id === id).length;
  const remainingAcross = quotaRows.reduce((n, q) => n + (q.total_remaining ?? 0), 0);

  const rows = profileRows.filter((p) => {
    const sub = subByCandidate.get(p.id);
    return !planFilter || sub?.plan_id === planFilter;
  });

  return (
    <div className="animate-fade-in">
      <PageHeader title="Plans & Packages" description="Candidate plans, quotas and administrative adjustments." />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users} label="Starter candidates" value={String(countByPlan("starter"))} />
        <StatCard icon={Users} label="Premium candidates" value={String(countByPlan("premium"))} />
        <StatCard icon={Users} label="Premium+ candidates" value={String(countByPlan("premium_plus"))} />
        <StatCard icon={Briefcase} label="Applications submitted" value={String(submittedCount)} />
        <StatCard icon={Package} label="Applications awaiting review" value={String(awaitingReview)} />
        <StatCard icon={CreditCard} label="Applications remaining" value={String(remainingAcross)} />
      </div>

      <form method="get" className="mt-6 max-w-xs">
        <label className="text-xs font-medium text-slate-500">Filter by plan</label>
        <div className="mt-1 flex gap-2">
          <Select name="plan" defaultValue={planFilter}>
            <option value="">All plans</option>
            {PLANS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          <Button type="submit" variant="secondary">Filter</Button>
        </div>
      </form>

      <Card className="mt-6">
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <div className="p-6"><EmptyState icon={Inbox} title="No candidates" description="No candidates match this filter." /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Candidate</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Categories</th>
                    <th className="px-4 py-3">Allowed</th><th className="px-4 py-3">Submitted</th><th className="px-4 py-3">Remaining</th>
                    <th className="px-4 py-3">Activation</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3">Activity</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => {
                    const sub = subByCandidate.get(p.id);
                    const q = quotaByCandidate.get(p.id);
                    const plan = sub ? getPlan(sub.plan_id) : undefined;
                    const selected = catsByCandidate.get(p.id) ?? [];
                    return (
                      <tr key={p.id} className="border-b border-slate-100 align-top last:border-0">
                        <td className="px-4 py-3"><div className="font-medium text-navy-900">{p.full_name}</div><div className="text-xs text-slate-500">{p.email}</div><div className="text-xs font-medium text-slate-700">OS #{p.os_number ?? "—"}</div></td>
                        <td className="px-4 py-3">{plan?.name ?? "—"}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">{selected.length}/{plan?.maxJobCategories ?? 0}{selected.length ? `: ${selected.join(", ")}` : ""}</td>
                        <td className="px-4 py-3">{q?.total_allowed ?? plan?.maxApplications ?? 0}</td>
                        <td className="px-4 py-3">{q?.total_submitted ?? 0}</td>
                        <td className="px-4 py-3">{q?.total_remaining ?? (plan?.maxApplications ?? 0)}</td>
                        <td className="px-4 py-3"><Badge variant={sub?.status === "active" ? "green" : "blue"}>{sub?.status ?? "—"}</Badge></td>
                        <td className="px-4 py-3 text-xs">{sub?.payment_status ?? "not_required"}</td>
                        <td className="px-4 py-3 text-xs"><Link className="text-brand-600 hover:underline" href={`/admin/candidates/${p.id}`}>View</Link></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Administrative adjustments (always audited) */}
      <Card className="mt-6">
        <CardHeader title="Administrative adjustments" />
        <CardContent className="space-y-6">
          <form action={adminSetCandidatePlanFormAction} className="grid gap-2 sm:grid-cols-4">
            <Input name="candidateId" placeholder="candidate UUID" required />
            <Select name="planId" required>{PLANS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
            <Input name="reason" placeholder="reason (required context)" />
            <Button type="submit">Assign plan</Button>
          </form>
          <form action={adminAdjustQuotaFormAction} className="grid gap-2 sm:grid-cols-5">
            <Input name="candidateId" placeholder="candidate UUID" required />
            <Input name="totalAllowed" type="number" min={0} placeholder="total allowed" required />
            <Input name="totalSubmitted" type="number" min={0} placeholder="total submitted (optional)" />
            <Input name="reason" placeholder="reason (required)" required />
            <Button type="submit">Adjust quota</Button>
          </form>
          <form action={adminSetApplicationsCompletedFormAction} className="grid gap-2 sm:grid-cols-4">
            <Input name="candidateId" placeholder="candidate UUID (or use OS)" />
            <Input name="osNumber" placeholder="OS number" />
            <Select name="applicationsCompleted" required defaultValue="true">
              <option value="true">applications_completed = true</option>
              <option value="false">applications_completed = false</option>
            </Select>
            <Button type="submit">Marcar quantidade comprada enviada</Button>
          </form>
          <form action={adminSetPackageStatusByOsFormAction} className="grid gap-2 sm:grid-cols-4">
            <Input name="osNumber" placeholder="OS number, e.g. 04211611 or OS #04211611" required />
            <Select name="status" required defaultValue="active">
              <option value="active">active</option><option value="suspended">suspended</option><option value="cancelled">cancelled</option><option value="expired">expired</option><option value="awaiting_activation">awaiting_activation</option>
            </Select>
            <Select name="payment_status">
              <option value="">payment unchanged</option><option value="not_required">not_required</option><option value="pending">pending</option><option value="paid">paid</option><option value="failed">failed</option><option value="refunded">refunded</option>
            </Select>
            <Button type="submit">Set status by OS</Button>
            <Input name="reason" placeholder="reason" className="sm:col-span-4" />
          </form>
          <form action={adminSetPackageStatusFormAction} className="grid gap-2 sm:grid-cols-4">
            <Input name="subscriptionId" placeholder="subscription UUID" required />
            <Select name="status" required>
              <option value="active">active</option><option value="suspended">suspended</option><option value="cancelled">cancelled</option><option value="expired">expired</option><option value="awaiting_activation">awaiting_activation</option>
            </Select>
            <Input name="reason" placeholder="reason" />
            <Button type="submit">Set status</Button>
          </form>
          <p className="text-xs text-slate-500">Every quota/plan/status change is recorded in `administrative_audit_logs`. Last update: {new Date().toISOString()}</p>
        </CardContent>
      </Card>
    </div>
  );
}

