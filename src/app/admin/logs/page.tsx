import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminModule } from "@/components/admin/admin-module";
import { Card, CardContent } from "@/components/ui/card";

export default async function AdminLogsPage() {
  await requireAdmin();
  const supabase = await createClient();

  const { data, error } = await supabase.from("audit_logs").select("id, event_type, outcome, created_at").order("created_at", { ascending: false }).limit(100);

  return (
    <AdminModule title="Logs" description="public.audit_logs." status={error ? "requires_schema" : "ready"} dbTables={["audit_logs"]}>
      <Card className="mt-6"><CardContent className="space-y-2 p-4">
        {(data ?? []).map((l) => {
          const row = l as { id: string; event_type: string; outcome: string; created_at: string };
          return <div key={row.id} className="rounded-lg border border-slate-100 p-3 text-sm">{row.event_type} · {row.outcome}<p className="text-xs text-slate-400">{row.created_at}</p></div>;
        })}
      </CardContent></Card>
    </AdminModule>
  );
}
