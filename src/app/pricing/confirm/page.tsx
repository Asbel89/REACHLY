import { Check, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { AWAITING_ACTIVATION, getPlan, HUMAN_REVIEW_COPY, HUMAN_REVIEW_TITLE } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Plan confirmation — REACHLY" };

export default async function PlanConfirmPage() {
  const user = await requireUser();
  const supabase = await createClient();

  const { data: sub } = await supabase
    .from("candidate_subscriptions")
    .select("plan_id, status, payment_status, acknowledged_service_explanation, selected_at")
    .eq("candidate_id", user.id)
    .in("status", ["awaiting_activation", "active", "suspended"])
    .order("selected_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!sub) redirect("/pricing");

  const plan = getPlan(sub.plan_id as string);
  const { data: quota } = await supabase
    .from("application_quotas")
    .select("total_allowed, total_submitted, total_remaining")
    .eq("candidate_id", user.id)
    .maybeSingle();
  const { count: categoryCount } = await supabase
    .from("candidate_job_categories")
    .select("id", { count: "exact", head: true })
    .eq("candidate_id", user.id);

  const maxJobCategories = plan?.maxJobCategories ?? 0;
  const totalAllowed = (quota?.total_allowed as number | undefined) ?? plan?.maxApplications ?? 0;
  const totalSubmitted = (quota?.total_submitted as number | undefined) ?? 0;
  const totalRemaining = (quota?.total_remaining as number | undefined) ?? totalAllowed;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <Card>
        <CardContent className="p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-4 ring-emerald-50">
              <ShieldCheck className="size-5" aria-hidden />
            </span>
            <div>
              <h1 className="text-xl font-semibold text-navy-900">Plan confirmation</h1>
              <p className="text-sm text-slate-500">{plan?.name ?? "—"}</p>
            </div>
          </div>

          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4">
              <dt className="text-xs uppercase tracking-wide text-slate-500">Plan status</dt>
              <dd className="mt-1 text-sm font-semibold text-amber-700">{AWAITING_ACTIVATION}</dd>
              <p className="mt-1 text-xs text-slate-500">No successful payment has been recorded. Payment status is set only from a verified payment confirmation.</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <dt className="text-xs uppercase tracking-wide text-slate-500">Price</dt>
              <dd className="mt-1 text-sm font-semibold text-navy-900">€{plan?.priceEur ?? 0} one-time</dd>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <dt className="text-xs uppercase tracking-wide text-slate-500">Job categories</dt>
              <dd className="mt-1 text-sm font-semibold text-navy-900">{categoryCount ?? 0} / {maxJobCategories}</dd>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <dt className="text-xs uppercase tracking-wide text-slate-500">Applications</dt>
              <dd className="mt-1 text-sm font-semibold text-navy-900">{totalSubmitted} / {totalAllowed} submitted · {totalRemaining} remaining</dd>
            </div>
          </dl>

          {plan ? (
            <ul className="mt-6 space-y-2 text-sm text-slate-600">
              {plan.features.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          ) : null}

          {/* Human-reviewed notice */}
          <section className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h2 className="text-sm font-semibold text-navy-900">{HUMAN_REVIEW_TITLE}</h2>
            <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-600">{HUMAN_REVIEW_COPY}</p>
          </section>


          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/dashboard" className={buttonVariants({ variant: "primary" })}>Go to dashboard</Link>
            <Link href="/pricing" className={buttonVariants({ variant: "secondary" })}>Choose a different plan</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
