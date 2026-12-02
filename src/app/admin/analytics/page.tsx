import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { SUBMITTED_STATUSES } from "@/lib/constants";

export default async function AdminAnalyticsPage() {
  await requireAdmin();
  const supabase = await createClient();

  const [{ data: profiles }, { data: apps }, { data: subs }, { data: resumes }] = await Promise.all([
    supabase.from("profiles").select("id, created_at"),
    supabase.from("applications").select("id, status, created_at"),
    supabase.from("candidate_subscriptions").select("id, plan_id, status, created_at"),
    supabase.from("resumes").select("id"),
  ]);

  const p = profiles ?? [];
  const a = apps ?? [];
  const s = subs ?? [];
  const r = resumes ?? [];

  const submitted = a.filter((x) => SUBMITTED_STATUSES.includes((x as { status: string }).status as never)).length;

  return (
    <div className="animate-fade-in">
      <PageHeader title="Analytics" description="Métricas reais do Supabase." />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card><CardContent className="p-5"><p className="text-xs text-slate-500">Usuários</p><p className="text-2xl font-semibold">{p.length}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-500">Candidaturas</p><p className="text-2xl font-semibold">{a.length}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-500">Enviadas</p><p className="text-2xl font-semibold">{submitted}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-500">Assinaturas</p><p className="text-2xl font-semibold">{s.length}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-500">Currículos</p><p className="text-2xl font-semibold">{r.length}</p></CardContent></Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Distribuição de planos" />
        <CardContent className="space-y-2">
          {["starter", "premium", "premium_plus"].map((plan) => (
            <div key={plan} className="flex justify-between rounded-lg border border-slate-100 p-3 text-sm">
              <span>{plan}</span>
              <span>{s.filter((x) => (x as { plan_id: string }).plan_id === plan).length}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
