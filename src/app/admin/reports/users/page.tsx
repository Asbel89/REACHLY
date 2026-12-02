import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminReportsUsersPage() {
  await requireAdmin();
  return <AdminModule title="Relatórios de Usuários" description="Use /admin/profile e /admin/analytics. Exportação não implementada." status="ready" dbTables={["profiles", "user_roles"]} />;
}
