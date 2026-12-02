import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminRefundsPage() {
  await requireAdmin();
  return <AdminModule title="Reembolsos" description="Não simula reembolsos. Requer tabela refunds + gateway externo." status="requires_integration" />;
}
