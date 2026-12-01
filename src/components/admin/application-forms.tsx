"use client";

import { Save, ShieldCheck, StickyNote } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { addApplicationNoteAction, updateApplicationStatusAction } from "@/actions/admin";
import { useI18n } from "@/components/providers/i18n-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { formatDate } from "@/lib/i18n";
import type { ApplicationStatus } from "@/lib/constants";

const REQUIRES_DATE: ApplicationStatus[] = [
  "submitted",
  "viewed_confirmed",
  "response_received",
  "interview_scheduled",
];

export function UpdateStatusForm({
  applicationId,
  currentStatus,
  transitions,
  submittedAt,
}: {
  applicationId: string;
  currentStatus: ApplicationStatus;
  transitions: ApplicationStatus[];
  submittedAt: string | null;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [nextStatus, setNextStatus] = useState<ApplicationStatus | "">(
    transitions[0] ?? "",
  );
  const [feedback, setFeedback] = useState<{ error?: string; success?: boolean }>({});
  const [pending, startTransition] = useTransition();

  const needsDate = Boolean(
    nextStatus && REQUIRES_DATE.includes(nextStatus) && !submittedAt,
  );

  function run(status: ApplicationStatus, description: string, date: string) {
    setFeedback({});
    const formData = new FormData();
    formData.set("applicationId", applicationId);
    formData.set("status", status);
    formData.set("description", description);
    formData.set("submittedDate", date);

    startTransition(async () => {
      const result = await updateApplicationStatusAction(formData);
      if (result.error) {
        setFeedback({ error: result.error });
        return;
      }
      setFeedback({ success: true });
      router.refresh();
    });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!nextStatus) return;
    const formData = new FormData(event.currentTarget);
    run(
      nextStatus,
      String(formData.get("description") ?? ""),
      String(formData.get("submittedDate") ?? ""),
    );
  }

  return (
    <div className="space-y-4">
      {feedback.error && <Alert variant="error">{feedback.error}</Alert>}
      {feedback.success && <Alert variant="success">{t("admin.statusUpdated")}</Alert>}

      {transitions.length === 0 ? (
        <Alert variant="info">{t("admin.noTransitions")}</Alert>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <Field label={t("admin.newStatus")} htmlFor="status-next">
            <Select
              id="status-next"
              value={nextStatus}
              onChange={(event) => {
                setNextStatus(event.target.value as ApplicationStatus);
                setFeedback({});
              }}
            >
              {transitions.map((status) => (
                <option key={status} value={status}>
                  {t(`statuses.${status}`)}
                </option>
              ))}
            </Select>
          </Field>

          {needsDate && (
            <Field
              label={t("admin.submittedDate")}
              htmlFor="status-date"
              hint={t("admin.submittedDateHint")}
            >
              <Input id="status-date" name="submittedDate" type="date" required />
            </Field>
          )}

          {submittedAt && (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
              {t("admin.submittedOn")} {formatDate(submittedAt, locale)}
            </p>
          )}

          <Field
            label={t("admin.statusDescription")}
            htmlFor="status-description"
            hint={t("admin.statusHistoryHint")}
          >
            <Textarea
              id="status-description"
              name="description"
              placeholder={t("admin.statusDescriptionPlaceholder")}
              maxLength={2000}
            />
          </Field>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" loading={pending} disabled={pending}>
              {!pending && <Save className="size-3.5" aria-hidden />}
              {pending ? t("admin.savingStatus") : t("admin.saveStatus")}
            </Button>

            {currentStatus === "pending_review" &&
              transitions.includes("approved") && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={pending}
                  onClick={() => run("approved", "", "")}
                >
                  <ShieldCheck className="size-3.5" aria-hidden />
                  {t("admin.approveCta")}
                </Button>
              )}
          </div>

          <p className="text-xs leading-relaxed text-slate-500">
            {t("admin.approveHint")}
          </p>
        </form>
      )}
    </div>
  );
}

export function InternalNoteForm({ applicationId }: { applicationId: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [feedback, setFeedback] = useState<{ error?: string; success?: boolean }>({});
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("applicationId", applicationId);
    setFeedback({});

    startTransition(async () => {
      const result = await addApplicationNoteAction(formData);
      if (result.error) {
        setFeedback({ error: result.error });
        return;
      }
      form.reset();
      setFeedback({ success: true });
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      {feedback.error && <Alert variant="error">{feedback.error}</Alert>}
      {feedback.success && <Alert variant="success">{t("admin.noteAdded")}</Alert>}

      <Textarea
        name="note"
        placeholder={t("admin.notePlaceholder")}
        maxLength={4000}
        required
        aria-label={t("admin.notePlaceholder")}
      />

      <Button type="submit" size="sm" loading={pending} disabled={pending}>
        {!pending && <StickyNote className="size-3.5" aria-hidden />}
        {t("admin.addNote")}
      </Button>
    </form>
  );
}
