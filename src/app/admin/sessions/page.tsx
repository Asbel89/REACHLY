import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminSessionsPage() {
  await requireAdmin();
  return <AdminModule title="Sessões Ativas" description="Supabase Auth sessions não são listadas. Requer service-role + tabela sessions. Não simula." status="requires_integration" />;
}
