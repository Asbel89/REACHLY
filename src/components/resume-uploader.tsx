"use client";

import { CheckCircle2, FileText, Loader2, Lock, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { uploadResumeAction } from "@/actions/onboarding";
import { useI18n } from "@/components/providers/i18n-provider";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { MAX_RESUME_BYTES } from "@/lib/constants";
import { formatDate } from "@/lib/i18n";
import { cn, formatBytes } from "@/lib/utils";
import type { ResumeInfo } from "@/types/onboarding";

export function ResumeUploader({
  resume,
  onUploaded,
  className,
}: {
  resume: ResumeInfo | null;
  onUploaded?: (resume: ResumeInfo) => void;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  function openPicker() {
    inputRef.current?.click();
  }

  function submitFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setSuccess(false);

    if (!file.name.toLowerCase().endsWith(".pdf") || file.type !== "application/pdf") {
      setError(t("validation.pdfOnly"));
      return;
    }
    if (file.size > MAX_RESUME_BYTES) {
      setError(t("validation.fileTooLarge"));
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.set("file", file);
      const result = await uploadResumeAction(formData);

      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.resume) {
        setSuccess(true);
        if (onUploaded) {
          onUploaded(result.resume);
        } else {
          router.refresh();
        }
      }
    });
  }

  return (
    <div className={cn("space-y-4", className)}>
      {resume && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <FileText className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                {t("onboarding.currentFile")}
              </p>
              <p className="mt-0.5 truncate text-sm font-semibold text-navy-900">{resume.fileName}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {formatBytes(resume.fileSize)} · {t("onboarding.uploadedOn", {
                  date: formatDate(resume.createdAt, locale),
                })}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={`/api/resumes/${resume.id}`}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              {t("onboarding.viewFile")}
            </a>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={openPicker}
              disabled={pending}
            >
              {t("onboarding.replaceFile")}
            </Button>
          </div>
        </div>
      )}

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          submitFile(event.dataTransfer.files?.[0]);
        }}
        className={cn(
          "rounded-xl border-2 border-dashed p-6 text-center transition-colors",
          dragging ? "border-brand-400 bg-brand-50/60" : "border-slate-200 bg-slate-50/50",
          pending && "opacity-80",
        )}
      >
        <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-white text-navy-700 shadow-sm ring-1 ring-slate-200">
          {pending ? (
            <Loader2 className="size-5 animate-spin" aria-hidden />
          ) : (
            <Upload className="size-5" aria-hidden />
          )}
        </span>
        <p className="mt-3 text-sm font-medium text-navy-900">
          {pending ? t("onboarding.uploading") : t("onboarding.uploadHint")}
        </p>
        <p className="mt-1 text-xs text-slate-500">{t("onboarding.maxSize")}</p>
        <div className="mt-4">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={openPicker}
            disabled={pending}
          >
            {resume ? t("onboarding.replaceFile") : t("onboarding.uploadCta")}
          </Button>
        </div>
        <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-slate-400">
          <Lock className="size-3" aria-hidden />
          {t("onboarding.cvSubtitle")}
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        onChange={(event) => {
          submitFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      {error && <Alert variant="error">{error}</Alert>}
      {success && !pending && (
        <Alert variant="success">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="size-4" aria-hidden />
            {t("onboarding.uploadSuccess")}
          </span>
        </Alert>
      )}
    </div>
  );
}
