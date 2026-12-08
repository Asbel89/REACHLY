"use client";

import { Download, FileText, Loader2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { adminRemoveResumeFileAction, adminUploadResumeFileAction } from "@/actions/admin-resume-files";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { formatDate, type Locale } from "@/lib/i18n";
import { formatBytes } from "@/lib/utils";

const MAX_BYTES = 5 * 1024 * 1024;

export interface AdminResumeFile {
  id: string;
  file_name: string;
  file_size: number;
  created_at: string;
}

export function AdminResumeUploader({
  candidateId,
  files,
  locale,
}: {
  candidateId: string;
  files: AdminResumeFile[];
  locale: Locale;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  function uploadSelectedFiles() {
    if (selectedFiles.length === 0) return;

    setError(null);
    setSuccess(false);

    const localErrors: string[] = [];
    const filesToUpload: File[] = [];

    for (const file of selectedFiles) {
      if (!file.name.toLowerCase().endsWith(".pdf")) {
        localErrors.push(`${file.name}: envie apenas PDF.`);
        continue;
      }
      if (file.size === 0) {
        localErrors.push(`${file.name}: arquivo vazio.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        localErrors.push(`${file.name}: PDF até 5 MB.`);
        continue;
      }
      filesToUpload.push(file);
    }

    if (localErrors.length > 0 && filesToUpload.length === 0) {
      setError(localErrors.join("\n"));
      return;
    }

    startTransition(async () => {
      const errors = [...localErrors];

      // Server actions receive one PDF at a time; all selected PDFs are processed.
      for (const file of filesToUpload) {
        const formData = new FormData();
        formData.set("candidateId", candidateId);
        formData.set("file", file);

        const result = await adminUploadResumeFileAction(formData);
        if (result.error) errors.push(`${file.name}: ${result.error}`);
      }

      if (errors.length > 0) {
        setError(errors.join("\n"));
      } else {
        setSuccess(true);
      }

      setSelectedFiles([]);
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
    });
  }

  function removeFile(id: string) {
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", id);
      const result = await adminRemoveResumeFileAction(formData);
      if (result.error) setError(result.error);
      else router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-dashed border-slate-300 p-4">
        <label className="block text-xs font-medium text-slate-500" htmlFor="admin-resume-files">
          PDFs de currículo (máx. 5 MB por arquivo)
        </label>
        <input
          ref={inputRef}
          id="admin-resume-files"
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-navy-900 file:px-3 file:py-2 file:text-xs file:font-medium file:text-white hover:file:bg-navy-800"
          disabled={pending}
          onChange={(event) => {
            setSelectedFiles(Array.from(event.target.files ?? []));
            setError(null);
            setSuccess(false);
          }}
        />
        {selectedFiles.length > 0 && (
          <p className="mt-2 text-xs text-slate-500">
            {selectedFiles.length} arquivo{selectedFiles.length === 1 ? "" : "s"} selecionado
            {selectedFiles.length === 1 ? "" : "s"}.
          </p>
        )}
        <Button
          type="button"
          className="mt-3 gap-2"
          size="sm"
          loading={pending}
          disabled={selectedFiles.length === 0}
          onClick={uploadSelectedFiles}
        >
          {!pending && <Upload className="size-4" aria-hidden />}
          Enviar PDF{selectedFiles.length === 1 ? "" : "s"}
        </Button>
      </div>

      {error && <Alert variant="error">{error}</Alert>}
      {success && !pending && <Alert variant="success">Currículos enviados com sucesso.</Alert>}

      {files.length === 0 ? (
        <p className="text-sm text-slate-500">Nenhum PDF enviado pela administração.</p>
      ) : (
        <ul className="space-y-3">
          {files.map((file) => (
            <li key={file.id} className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <FileText className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-navy-900">{file.file_name}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatBytes(file.file_size)} · {formatDate(file.created_at, locale)}
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  <a
                    href={`/api/resume-files/${file.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline"
                  >
                    <Download className="size-3.5" aria-hidden />
                    Baixar
                  </a>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 hover:underline disabled:opacity-50"
                    disabled={pending}
                    onClick={() => removeFile(file.id)}
                  >
                    {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
                    Remover
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
