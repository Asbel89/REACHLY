import { FileText } from "lucide-react";

import { adminUploadApplicationFileFormAction } from "@/actions/admin-application-file";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { requireAdmin } from "@/lib/auth";

export default async function AdminApplicationFilePage() {
  await requireAdmin();

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Arquivo de candidaturas"
        description="Envie UM PDF. O usuário vê em Candidaturas."
      />

      <Card className="mt-6">
        <CardHeader title="Upload PDF" description="Informe OS ou user_UUID. Substitui o arquivo anterior do usuário." />
        <CardContent>
          <form action={adminUploadApplicationFileFormAction} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-slate-500">
                OS (preferido)
                <Input name="osNumber" placeholder="04211611 ou OS #04211611" className="mt-1" />
              </label>
              <label className="text-xs font-medium text-slate-500">
                user_UUID (alternativa)
                <Input name="candidateId" placeholder="UUID do usuário" className="mt-1" />
              </label>
            </div>

            <label className="flex items-start gap-2 rounded-lg border border-slate-200 p-3 text-xs font-medium text-slate-600">
              <input type="checkbox" name="applicationsCompleted" value="true" className="mt-0.5" />
              <span>Marcar que fez todas as candidaturas do usuário. SOMENTE ADMIN. Pode marcar sem enviar PDF. Usuário verá progresso: quantidade comprada enviada = Sim.</span>
            </label>

            <label className="block text-xs font-medium text-slate-500">
              Número de candidaturas enviadas para empresas
              <Input name="applicationsSent" type="number" min={0} step={1} placeholder="Ex.: 10" className="mt-1" />
              <span className="mt-1 block text-[11px] text-slate-400">Usuário vê em tempo real em /dashboard/plan. Não precisa anexar PDF.</span>
            </label>

            <label className="block text-xs font-medium text-slate-500">
              PDF de candidaturas (máx. 5 MB)
              <Input
                name="file"
                type="file"
                accept="application/pdf,.pdf"
                className="mt-1"
              />
            </label>

            <Button type="submit" className="gap-2">
              <FileText className="size-4" aria-hidden />
              Enviar PDF
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
