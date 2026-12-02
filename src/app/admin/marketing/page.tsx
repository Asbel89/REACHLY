import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminMarketingPage() {
  await requireAdmin();
  return <AdminModule title="Marketing" description="Usa notifications in-app. Não há e-mail marketing." status="ready" dbTables={["notifications"]} />;
}
