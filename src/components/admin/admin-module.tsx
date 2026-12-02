import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export type AdminModuleStatus = "ready" | "requires_schema" | "requires_integration" | "not_implemented";

export function AdminModule({
  title,
  description,
  status = "not_implemented",
  dbTables = [],
  children,
}: {
  title: string;
  description: string;
  status?: AdminModuleStatus;
  dbTables?: string[];
  children?: React.ReactNode;
}) {
  const label =
    status === "ready" ? "Dados reais" :
    status === "requires_schema" ? "Requer schema" :
    status === "requires_integration" ? "Requer integração externa" :
    "Não implementado";

  return (
    <div className="animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-navy-900">{title}</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">{description}</p>
        </div>
        <Badge variant={status === "ready" ? "green" : "amber"}>{label}</Badge>
      </div>

      {dbTables.length > 0 ? (
        <p className="mt-3 text-xs text-slate-500">Fonte: {dbTables.join(", ")}</p>
      ) : null}

      {children ? children : (
        <Card className="mt-6">
          <CardHeader title="Estado do módulo" />
          <CardContent className="text-sm leading-relaxed text-slate-600">
            <p>Não há dados reais conectados para este módulo no Supabase atual.</p>
            <p className="mt-2">Não criei botões sem ação nem dados fictícios.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
