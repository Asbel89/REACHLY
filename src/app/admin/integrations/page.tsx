import { requireAdmin } from "@/lib/auth";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { AdminModule } from "@/components/admin/admin-module";
import { Card, CardContent } from "@/components/ui/card";

export default async function AdminIntegrationsPage() {
  await requireAdmin();
  const config = getSupabaseConfig();

  return (
    <AdminModule title="Integrações" description="Supabase + WhatsApp. Sem Stripe. Não inventa integrações." status="ready" dbTables={["supabase", "whatsapp"]}>
      <Card className="mt-6"><CardContent className="space-y-2 text-sm p-4">
        <div>Supabase configured: {config.configured ? "yes" : "no"}</div>
        <div>WhatsApp: WHATSAPP_NUMBER + wa.me</div>
        <div>Payment gateway: none</div>
      </CardContent></Card>
    </AdminModule>
  );
}
