import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminJobsPage() {
  await requireAdmin();
  return <AdminModule title="Vagas" description="Não há tabela jobs. applications = candidaturas. Sem aprovação/publicação de vagas inventada." status="requires_schema" dbTables={["applications"]} />;
}
