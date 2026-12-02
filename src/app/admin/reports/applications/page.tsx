import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminReportsApplicationsPage() {
  await requireAdmin();
  return <AdminModule title="Relatórios de Candidaturas" description="Use /admin/applications. Exportação não implementada." status="ready" dbTables={["applications", "application_history"]} />;
}
