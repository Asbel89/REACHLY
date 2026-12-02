import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminFeedbacksPage() {
  await requireAdmin();
  return <AdminModule title="Feedbacks" description="Não há tabela feedbacks. Requer schema." status="requires_schema" />;
}
