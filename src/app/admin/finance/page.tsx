import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminModule } from "@/components/admin/admin-module";
import { Card, CardContent } from "@/components/ui/card";

export default async function AdminFinancePage() {
  await requireAdmin();
  const supabase = await createClient();

  const { data: subs } = await supabase.from("candidate_subscriptions").select("id, plan_id, payment_status, status");
  const rows = subs ?? [];
  const paid = rows.filter((r) => (r as { payment_status: string }).payment_status === "paid").length;
  const pending = rows.filter((r) => (r as { payment_status: string }).payment_status === "pending").length;
  const refunded = rows.filter((r) => (r as { payment_status: string }).payment_status === "refunded").length;

  return (
    <AdminModule
      title="Financeiro"
      description="Contagens reais de payment_status. Não há gateway, receita inventada ou simulação."
      status="ready"
      dbTables={["candidate_subscriptions", "public.plans"]}
    >
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-5"><p className="text-xs text-slate-500">paid</p><p className="text-2xl font-semibold">{paid}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-500">pending</p><p className="text-2xl font-semibold">{pending}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-500">refunded</p><p className="text-2xl font-semibold">{refunded}</p></CardContent></Card>
      </div>
      <Card className="mt-6">
        <CardContent className="text-sm text-slate-600 p-4">
          Receita real requer integração externa. Não calculamos receita mensal/anual sem dados financeiros reais.
        </CardContent>
      </Card>
    </AdminModule>
  );
}
