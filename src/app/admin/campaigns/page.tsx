import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminCampaignsPage() {
  await requireAdmin();
  return <AdminModule title="Campanhas" description="Não há tabela campaigns. Requer schema + envio." status="requires_schema" />;
}
