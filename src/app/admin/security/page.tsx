import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";
import { Card, CardContent } from "@/components/ui/card";

export default async function AdminSecurityPage() {
  await requireAdmin();
  return (
    <AdminModule title="Segurança" description="RLS + isAdmin + admin-only server actions + audit. RBAC granular requer schema." status="ready" dbTables={["user_roles", "audit_logs"]}>
      <Card className="mt-6"><CardContent className="text-sm text-slate-600 p-4">Nenhum dado financeiro/pessoal extra exposto. Backend revalida admin.</CardContent></Card>
    </AdminModule>
  );
}
