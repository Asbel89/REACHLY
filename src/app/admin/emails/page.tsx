import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminEmailsPage() {
  await requireAdmin();
  return <AdminModule title="E-mails" description="Supabase Auth envia confirmação/recuperação. Não há e-mail transacional custom nem lista e-mail." status="requires_integration" />;
}
