import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminSupportPage() {
  await requireAdmin();
  return <AdminModule title="Suporte" description="Suporte via Contact. Não há ticketing. Use /admin/tickets quando schema existir." status="requires_schema" />;
}
