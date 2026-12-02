import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminModule } from "@/components/admin/admin-module";
import { Card, CardContent } from "@/components/ui/card";

export default async function AdminAuditPage() {
  await requireAdmin();
  const supabase = await createClient();

  const { data } = await supabase.from("administrative_audit_logs").select("id, action, entity_type, entity_id, timestamp").order("timestamp", { ascending: false }).limit(100);

  return (
    <AdminModule title="Auditoria" description="administrative_audit_logs + audit_logs." status="ready" dbTables={["administrative_audit_logs", "audit_logs"]}>
      <Card className="mt-6"><CardContent className="space-y-2 p-4">
        {(data ?? []).map((a) => {
          const row = a as { id: string; action: string; entity_type: string; entity_id: string | null; timestamp: string };
          return <div key={row.id} className="rounded-lg border border-slate-100 p-3 text-sm">{row.action} · {row.entity_type}<p className="text-xs text-slate-400">{row.entity_id ?? ""} · {row.timestamp}</p></div>;
        })}
      </CardContent></Card>
    </AdminModule>
  );
}
