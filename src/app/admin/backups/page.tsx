import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminBackupsPage() {
  await requireAdmin();
  return <AdminModule title="Backups" description="Backups Supabase no Dashboard, não via app. Não implementa backup falso." status="requires_integration" />;
}
