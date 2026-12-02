import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminTicketsPage() {
  await requireAdmin();
  return <AdminModule title="Tickets" description="Não há tabela tickets. Requer schema." status="requires_schema" />;
}
