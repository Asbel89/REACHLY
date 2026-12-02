import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminReportsFinancialPage() {
  await requireAdmin();
  return <AdminModule title="Relatórios Financeiros" description="Use /admin/finance. Sem dados financeiros inventados; exportação não implementada." status="ready" dbTables={["candidate_subscriptions", "public.plans"]} />;
}
