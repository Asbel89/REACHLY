import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminApiPage() {
  await requireAdmin();
  return <AdminModule title="API" description="Rotas internas /api existem; API pública externa não. Não cria chaves falsas." status="not_implemented" />;
}
