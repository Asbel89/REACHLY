import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminModule } from "@/components/admin/admin-module";
import { Card, CardContent } from "@/components/ui/card";

export default async function AdminAdministratorsPage() {
  await requireAdmin();
  const supabase = await createClient();

  const { data: roles } = await supabase.from("user_roles").select("user_id, role");
  const adminRows = (roles ?? []).filter((r) => (r as { role: string }).role === "admin");
  const ids = adminRows.map((r) => (r as { user_id: string }).user_id);
  const { data: profiles } = ids.length
    ? await supabase.from("profiles").select("id, full_name, email, created_at").in("id", ids)
    : { data: [] };

  return (
    <AdminModule title="Administradores" description="Contas com role admin no user_roles." status="ready" dbTables={["user_roles", "profiles"]}>
      <Card className="mt-6">
        <CardContent className="space-y-2 p-4">
          {(profiles ?? []).map((p) => {
            const row = p as { id: string; full_name: string; email: string; created_at: string };
            return (
              <div key={row.id} className="rounded-lg border border-slate-100 p-3 text-sm">
                <p className="font-medium">{row.full_name}</p>
                <p className="text-xs text-slate-500">{row.email} · admin · {row.created_at}</p>
              </div>
            );
          })}
          <p className="text-xs text-slate-500">
            RBAC completo (Super Admin / Financeiro / Suporte / Moderador) requer schema extra; hoje role=admin.
          </p>
        </CardContent>
      </Card>
    </AdminModule>
  );
}
