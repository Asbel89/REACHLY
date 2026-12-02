import { Check, Sparkles } from "lucide-react";
import type { Metadata } from "next";

import { selectPlanFormAction } from "@/actions/subscriptions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { HUMAN_REVIEW_COPY, HUMAN_REVIEW_TITLE, PLANS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Choose the plan that fits your job search. — REACHLY",
};

export default async function PricingPage() {
  const user = await requireUser();
  await getI18n();

  const supabase = await createClient();
  const { data: current } = await supabase
    .from("candidate_subscriptions")
    .select("plan_id, status, payment_status")
    .eq("candidate_id", user.id)
    .in("status", ["awaiting_activation", "active"])
    .order("selected_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <header className="mx-auto max-w-2xl text-center">
        <Badge variant="blue" className="mb-3">
          REACHLY
        </Badge>
        <h1 className="text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
          Choose the plan that fits your job search.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
          Select how many job categories and applications you want REACHLY to manage for you.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          One-time package prices. Not recurring subscriptions.
        </p>
      </header>

      <div className="mt-8 grid gap-6 md:grid-cols-3">
        {PLANS.map((plan) => {
          const isCurrent = current?.plan_id === plan.id;
          return (
            <Card
              key={plan.id}
              className={`flex h-full flex-col ${plan.mostPopular ? "ring-2 ring-brand-500" : ""}`}
            >
              <CardHeader
                title={
                  <span className="flex items-center justify-between gap-2">
                    <span>{plan.name}</span>
                    {plan.mostPopular ? (
                      <Badge variant="blue" className="gap-1">
                        <Sparkles className="size-3" aria-hidden /> Most Popular
                      </Badge>
                    ) : null}
                  </span>
                }
                description={
                  <span>
                    <span className="text-2xl font-semibold text-navy-900">€{plan.priceEur}</span>
                    <span className="text-sm font-normal text-slate-500"> one-time</span>
                    <span className="mt-1 block text-sm text-slate-600">
                      {plan.maxJobCategories} job {plan.maxJobCategories === 1 ? "category" : "categories"} /{" "}
                      {plan.maxApplications} applications
                    </span>
                  </span>
                }
              />
              <CardContent className="flex flex-1 flex-col">
                <ul className="space-y-2 text-sm text-slate-600">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <form action={selectPlanFormAction} className="mt-6 space-y-3">
                  <input type="hidden" name="planId" value={plan.id} />
                  <label className="flex items-start gap-2 text-xs leading-relaxed text-slate-600">
                    <input type="checkbox" name="acknowledged" value="true" required className="mt-0.5" />
                    <span>{HUMAN_REVIEW_TITLE} I understand this is not a guarantee of job offers, interviews or responses.</span>
                  </label>
                  <Button type="submit" className="w-full" variant={plan.mostPopular ? "primary" : "secondary"}>
                    {isCurrent ? "Selected" : `Select ${plan.name}`}
                  </Button>
                </form>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Human-reviewed applications notice (under pricing cards) */}
      <section className="mx-auto mt-10 max-w-3xl rounded-2xl border border-slate-200 bg-slate-50 p-6">
        <h2 className="text-base font-semibold text-navy-900">{HUMAN_REVIEW_TITLE}</h2>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">{HUMAN_REVIEW_COPY}</p>
      </section>

    </div>
  );
}
