import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";

export default async function AdminCouponsPage() {
  await requireAdmin();
  return <AdminModule title="Cupons e Promoções" description="Não há tabela coupons. Requer schema + aplicação no checkout. Não inventa promoções." status="requires_schema" />;
}
