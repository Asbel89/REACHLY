import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminPaymentsPage() {
  await requireAdmin();
  return <AdminModule title="Pagamentos" description="Não há gateway de pagamento. Pagamento manual via WhatsApp + admin marca payment_status." status="requires_integration" />;
}
