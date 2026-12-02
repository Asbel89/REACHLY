import { requireAdmin } from "@/lib/auth";
import { AdminModule } from "@/components/admin/admin-module";
import Link from "next/link";

export default async function AdminReportsPage() {
  await requireAdmin();
  return (
    <AdminModule title="Relatórios Gerais" description="Relatórios reais básicos. Exportação CSV não implementada." status="ready" dbTables={["profiles", "applications", "candidate_subscriptions"]}>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link className="rounded-lg border px-3 py-2 text-sm" href="/admin/reports/financial">Financeiro</Link>
        <Link className="rounded-lg border px-3 py-2 text-sm" href="/admin/reports/users">Usuários</Link>
        <Link className="rounded-lg border px-3 py-2 text-sm" href="/admin/reports/applications">Candidaturas</Link>
      </div>
    </AdminModule>
  );
}
