import Link from "next/link";
import { redirect } from "next/navigation";

import { JobCategoryPicker } from "@/components/plan/job-category-picker";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { JOB_CATEGORY_EXAMPLES, getPlan } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

export default async function JobCategoriesPage() {
  const user = await requireUser();
  const supabase = await createClient();

  const { data: sub } = await supabase
    .from("candidate_subscriptions")
    .select("plan_id, status")
    .eq("candidate_id", user.id)
    .in("status", ["awaiting_activation", "active"])
    .order("selected_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!sub) redirect("/pricing");

  const plan = getPlan(sub.plan_id as string);
  const maxJobCategories = plan?.maxJobCategories ?? 1;

  const { data: cats } = await supabase
    .from("candidate_job_categories")
    .select("category")
    .eq("candidate_id", user.id)
    .order("category", { ascending: true });
  const initial = ((cats ?? []) as { category: string }[]).map((c) => c.category);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-semibold text-navy-900">Job categories</h1>
      <p className="mt-1 text-sm text-slate-600">{plan?.name ?? ""} — maximum {maxJobCategories} {maxJobCategories === 1 ? "category" : "categories"}.</p>
      <Card className="mt-6">
        <CardContent className="p-6">
          <JobCategoryPicker maxJobCategories={maxJobCategories} initial={initial} categories={JOB_CATEGORY_EXAMPLES} />
        </CardContent>
      </Card>
      <div className="mt-4">
        <Link href="/dashboard/plan" className={buttonVariants({ variant: "secondary" })}>Back to My Plan</Link>
      </div>
    </div>
  );
}
