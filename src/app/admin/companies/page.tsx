import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminCompaniesPage() {
  await requireAdmin();
  return <AdminModule title="Empresas" description="Não há tabela companies. Recrutadores derivados de applications em /admin/recruiters." status="requires_schema" dbTables={["applications"]} />;
}
