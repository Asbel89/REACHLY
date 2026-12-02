import { BellRing } from "lucide-react";

import { adminSendMessageFormAction } from "@/actions/admin-plans";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { requireAdmin } from "@/lib/auth";
import { formatOsNumber } from "@/lib/os";
import { createClient } from "@/lib/supabase/server";

interface CandidateOption {
  id: string;
  full_name: string;
  email: string;
  os_number: string | null;
}

export default async function AdminUpdatesPage() {
  await requireAdmin();
  const supabase = await createClient();

  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, os_number")
    .order("created_at", { ascending: false });

  const candidates = (data ?? []) as CandidateOption[];

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Enviar mensagem"
        description="Envia SOMENTE sua mensagem. Sem overview automático, OS, plano, quota, CVs ou candidaturas."
      />

      <Card className="mt-6">
        <CardHeader title="Mensagem ao usuário" description="Cria uma notificação in-app com exatamente o que você escrever." />
        <CardContent>
          <form action={adminSendMessageFormAction} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-slate-500">
                Usuário
                <Select name="candidateId" className="mt-1">
                  <option value="">Selecione um usuário</option>
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name || c.email} · {c.email} · {formatOsNumber(c.os_number)}
                    </option>
                  ))}
                </Select>
              </label>

              <label className="text-xs font-medium text-slate-500">
                OS (alternativa)
                <Input name="osNumber" placeholder="04211611 ou OS #04211611" className="mt-1" />
              </label>
            </div>

            <label className="block text-xs font-medium text-slate-500">
              Título
              <Input name="title" defaultValue="Mensagem do admin" className="mt-1" />
            </label>

            <label className="block text-xs font-medium text-slate-500">
              Mensagem
              <Textarea
                name="customMessage"
                required
                placeholder="Escreva somente a mensagem para o usuário."
                className="mt-1 min-h-32"
              />
            </label>

            <Button type="submit" className="gap-2">
              <BellRing className="size-4" aria-hidden />
              Enviar mensagem
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Ativar usuário / OS?" />
        <CardContent className="text-sm leading-relaxed text-slate-600">
          Para `awaiting_activation` → `active`, use `/admin/plans` → **Set status by OS** com `status=active`.  
          A ativação **não** envia mensagem automática.
        </CardContent>
      </Card>
    </div>
  );
}
