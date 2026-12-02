import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminModule } from "@/components/admin/admin-module";
import { Card, CardContent } from "@/components/ui/card";

export default async function AdminTransactionsPage() {
  await requireAdmin();
  const supabase = await createClient();

  const { data } = await supabase
    .from("candidate_subscriptions")
    .select("id, candidate_id, plan_id, payment_status, selected_at")
    .order("selected_at", { ascending: false })
    .limit(100);

  return (
    <AdminModule title="Transações" description="Subscription payment_status. Não há tabela transactions." status="ready" dbTables={["candidate_subscriptions"]}>
      <Card className="mt-6"><CardContent className="space-y-2 p-4">
        {(data ?? []).map((t) => {
          const row = t as { id: string; candidate_id: string; plan_id: string; payment_status: string; selected_at: string };
          return <div key={row.id} className="rounded-lg border border-slate-100 p-3 text-sm">{row.plan_id} · {row.payment_status}<p className="text-xs text-slate-500">{row.selected_at}</p></div>;
        })}
      </CardContent></Card>
    </AdminModule>
  );
}
