import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminModule } from "@/components/admin/admin-module";
import { Card, CardContent } from "@/components/ui/card";

export default async function AdminNotificationsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").select("id, user_id, title, message, is_read, created_at").order("created_at", { ascending: false }).limit(100);

  return (
    <AdminModule title="Notificações" description="notifications. Admin envia mensagem em /admin/updates." status="ready" dbTables={["notifications"]}>
      <Card className="mt-6"><CardContent className="space-y-2 p-4">
        {(data ?? []).map((n) => {
          const row = n as { id: string; title: string; message: string; is_read: boolean; created_at: string };
          return <div key={row.id} className="rounded-lg border border-slate-100 p-3 text-sm"><p className="font-medium">{row.title}</p><p className="text-slate-600">{row.message}</p><p className="text-xs text-slate-400">{row.is_read ? "lida" : "não lida"} · {row.created_at}</p></div>;
        })}
      </CardContent></Card>
    </AdminModule>
  );
}
