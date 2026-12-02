import { Download, FileText } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

interface ApplicationFileRow {
  id: string;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size: number;
  created_at: string;
  updated_at: string;
}

export default async function ApplicationsPage() {
  const user = await requireUser();
  const { t, locale } = await getI18n();
  const supabase = await createClient();

  const { data } = await supabase
    .from("candidate_application_files")
    .select("id, file_name, storage_path, mime_type, file_size, created_at, updated_at")
    .eq("user_id", user.id)
    .maybeSingle();

  const file = data as ApplicationFileRow | null;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Candidaturas"
        description="Arquivo de candidaturas"
        actions={<Badge variant="navy">1 PDF</Badge>}
      />

      <Card className="mt-6">
        <CardHeader title="Arquivo de candidaturas" description="Um único PDF enviado pela administração." />
        <CardContent>
          {!file ? (
            <EmptyState
              icon={FileText}
              title="Nenhum arquivo de candidaturas"
              description="A administração ainda não enviou seu PDF de candidaturas."
            />
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                  <FileText className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-navy-900">{file.file_name}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDate(file.updated_at || file.created_at, locale)} · {(file.file_size / 1024).toFixed(0)} KB · PDF
                  </p>
                </div>
              </div>

              <a
                href="/api/application-file"
                target="_blank"
                rel="noreferrer"
                className={`${buttonVariants({ variant: "primary" })} inline-flex gap-2`}
              >
                <Download className="size-4" aria-hidden />
                Abrir / baixar PDF
              </a>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
