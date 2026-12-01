"use client";

import { CheckCircle2, FileText, Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition, type FormEvent } from "react";

import { createApplicationAction } from "@/actions/admin";
import { useI18n } from "@/components/providers/i18n-provider";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { APPLICATION_METHOD_SUGGESTIONS } from "@/lib/constants";

export interface CandidateOption {
  id: string;
  fullName: string;
  email: string;
  resumes: {
    id: string;
    fileName: string;
    isCurrent: boolean;
    createdAt: string;
  }[];
}

interface Feedback {
  error?: string;
  successId?: string;
}

export function CreateApplicationForm({
  candidates,
  initialCandidateId,
}: {
  candidates: CandidateOption[];
  initialCandidateId: string;
}) {
  const { t } = useI18n();
  const [selectedId, setSelectedId] = useState(
    candidates.some((candidate) => candidate.id === initialCandidateId)
      ? initialCandidateId
      : "",
  );
  const [feedback, setFeedback] = useState<Feedback>({});
  const [pending, startTransition] = useTransition();

  const selected = useMemo(
    () => candidates.find((candidate) => candidate.id === selectedId) ?? null,
    [candidates, selectedId],
  );

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("candidateId", selectedId);
    setFeedback({});
    startTransition(async () => {
      const result = await createApplicationAction(formData);
      if (result.error) {
        setFeedback({ error: result.error });
        return;
      }
      form.reset();
      setFeedback({ successId: result.applicationId });
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      {feedback.error && <Alert variant="error">{feedback.error}</Alert>}
      {feedback.successId && (
        <Alert
          variant="success"
          title={t("admin.createSuccess")}
          action={
            <Link
              href={`/admin/applications/${feedback.successId}`}
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              {t("common.open")}
            </Link>
          }
        >
          {t("admin.createSubtitle")}
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t("admin.candidate")}
          htmlFor="create-candidate"
          hint={t("admin.candidateHint")}
          className="sm:col-span-2"
        >
          <Select
            id="create-candidate"
            name="candidateId"
            value={selectedId}
            onChange={(event) => {
              setSelectedId(event.target.value);
              setFeedback({});
            }}
            required
          >
            <option value="">{t("admin.selectCandidate")}</option>
            {candidates.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.fullName}
                {candidate.email ? ` — ${candidate.email}` : ""}
              </option>
            ))}
          </Select>
        </Field>

        <Field label={t("admin.company")} htmlFor="create-company">
          <Input
            id="create-company"
            name="companyName"
            placeholder={t("admin.companyPlaceholder")}
            maxLength={160}
            required
          />
        </Field>

        <Field label={t("admin.position")} htmlFor="create-position">
          <Input
            id="create-position"
            name="jobPosition"
            placeholder={t("admin.positionPlaceholder")}
            maxLength={160}
            required
          />
        </Field>

        <Field label={t("admin.method")} htmlFor="create-method">
          <Input
            id="create-method"
            name="method"
            placeholder={t("admin.methodPlaceholder")}
            list="application-method-suggestions"
            maxLength={120}
            required
          />
          <datalist id="application-method-suggestions">
            {APPLICATION_METHOD_SUGGESTIONS.map((suggestion) => (
              <option key={suggestion} value={suggestion} />
            ))}
          </datalist>
        </Field>

        <Field
          label={t("admin.applicationEmail")}
          htmlFor="create-email"
          hint={t("admin.applicationEmailHint")}
        >
          <Input
            id="create-email"
            name="applicationEmail"
            type="email"
            placeholder="jobs@company.ie"
            maxLength={200}
          />
        </Field>

        <Field
          label={t("admin.resume")}
          htmlFor="create-resume"
          hint={t("admin.resumeHint")}
          className="sm:col-span-2"
        >
          <Select
            id="create-resume"
            name="resumeId"
            defaultValue=""
            disabled={!selected || selected.resumes.length === 0}
          >
            <option value="">
              {selected && selected.resumes.length > 0
                ? t("admin.currentResumeOption")
                : t("admin.selectResume")}
            </option>
            {selected?.resumes.map((resume) => (
              <option key={resume.id} value={resume.id}>
                {resume.fileName}
                {resume.isCurrent ? ` — ${t("admin.currentResumeOption")}` : ` — ${t("admin.previousResumeOption")}`}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label={t("admin.description")}
          htmlFor="create-description"
          className="sm:col-span-2"
        >
          <Textarea
            id="create-description"
            name="description"
            placeholder={t("admin.descriptionPlaceholder")}
            maxLength={4000}
          />
        </Field>

        <Field
          label={t("admin.message")}
          htmlFor="create-message"
          className="sm:col-span-2"
        >
          <Textarea
            id="create-message"
            name="message"
            placeholder={t("admin.messagePlaceholder")}
            maxLength={6000}
          />
        </Field>

        <Field
          label={t("admin.internalNote")}
          htmlFor="create-note"
          hint={t("admin.internalNoteHint")}
          className="sm:col-span-2"
        >
          <Textarea
            id="create-note"
            name="internalNote"
            placeholder={t("admin.notePlaceholder")}
            maxLength={4000}
          />
        </Field>
      </div>

      {!selected && (
        <Alert variant="info">{t("admin.selectCandidateFirst")}</Alert>
      )}

      {selected && selected.resumes.length === 0 && (
        <Alert variant="warning">{t("admin.createNoResumeHint")}</Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
          <FileText className="mt-px size-3.5 shrink-0 text-slate-400" aria-hidden />
          {t("admin.createSubtitle")}
        </p>
        <Button
          type="submit"
          loading={pending}
          disabled={pending || !selectedId}
        >
          {!pending && <Plus className="size-4" aria-hidden />}
          {pending ? t("admin.creating") : t("admin.createCta")}
        </Button>
      </div>

      {feedback.successId && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-600">
          <CheckCircle2 className="size-3.5" aria-hidden />
          {t("admin.createSuccess")}
        </p>
      )}
    </form>
  );
}
