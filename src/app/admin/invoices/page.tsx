import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminInvoicesPage() {
  await requireAdmin();
  return <AdminModule title="Faturas" description="Não há tabela invoices. Requer schema + gateway externo." status="requires_schema" />;
}
