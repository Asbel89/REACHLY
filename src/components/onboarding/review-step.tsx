"use client";

import { ClipboardCheck, FileText, Pencil, ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";

import { useI18n } from "@/components/providers/i18n-provider";
import { Alert } from "@/components/ui/alert";
import { StepSection } from "@/components/onboarding/step-section";
import {
  AVAILABILITY_OPTIONS,
  EMPLOYMENT_TYPES,
  ENGLISH_LEVELS,
  WORK_AUTHORIZATIONS,
} from "@/lib/constants";
import { formatBytes } from "@/lib/utils";
import type { OnboardingFormValues, OnboardingStep, ResumeInfo } from "@/types/onboarding";

export function ReviewStep({
  form,
  resume,
  onEdit,
  isEdit,
}: {
  form: UseFormReturn<OnboardingFormValues>;
  resume: ResumeInfo | null;
  onEdit: (step: OnboardingStep) => void;
  isEdit: boolean;
}) {
  const { t } = useI18n();
  const values = form.watch();
  const errors = form.formState.errors;

  function labelFor(options: readonly { value: string; labelKey: string }[], value: string) {
    const option = options.find((item) => item.value === value);
    return option ? t(option.labelKey) : value;
  }

  return (
    <StepSection
      icon={ClipboardCheck}
      title={t("onboarding.reviewTitle")}
      subtitle={t("onboarding.reviewSubtitle")}
    >
      <div className="space-y-4">
        {isEdit && <Alert variant="info">{t("onboarding.alreadySubmitted")}</Alert>}

        <SummarySection title={t("onboarding.reviewPersonal")} onEdit={() => onEdit(1)}>
          <SummaryRow label={t("onboarding.fullName")} value={values.fullName} />
          <SummaryRow label={t("onboarding.email")} value={values.email} />
          <SummaryRow label={t("onboarding.phone")} value={values.phone} />
          <SummaryRow label={t("onboarding.whatsapp")} value={values.whatsapp} />
          <SummaryRow label={t("onboarding.location")} value={values.location} />
          <SummaryRow label={t("onboarding.eircode")} value={values.eircode} />
        </SummarySection>

        <SummarySection title={t("onboarding.reviewProfessional")} onEdit={() => onEdit(2)}>
          <SummaryRow label={t("onboarding.experience")} value={values.experience} wide />
          <SummaryRow label={t("onboarding.previousPositions")} value={values.previousPositions} />
          <SummaryRow
            label={t("onboarding.years")}
            value={values.yearsOfExperience ? `${values.yearsOfExperience} ${t("onboarding.yearsSuffix")}` : ""}
          />
          <SummaryRow label={t("onboarding.education")} value={values.education} wide />
          <SummaryRow label={t("onboarding.skills")} value={values.skills} wide />
        </SummarySection>

        <SummarySection title={t("onboarding.reviewPreferences")} onEdit={() => onEdit(3)}>
          <SummaryRow label={t("onboarding.preferredPositions")} value={values.preferredPositions} />
          <SummaryRow label={t("onboarding.preferredIndustries")} value={values.preferredIndustries} />
          <SummaryRow
            label={t("onboarding.employmentTypes")}
            value={values.employmentTypes
              .map((value) => labelFor(EMPLOYMENT_TYPES, value))
              .join(", ")}
          />
          <SummaryRow
            label={t("onboarding.englishLevel")}
            value={values.englishLevel ? labelFor(ENGLISH_LEVELS, values.englishLevel) : ""}
          />
          <SummaryRow
            label={t("onboarding.availability")}
            value={values.availability ? labelFor(AVAILABILITY_OPTIONS, values.availability) : ""}
          />
          <SummaryRow
            label={t("onboarding.workAuthorization")}
            value={
              values.workAuthorization
                ? labelFor(WORK_AUTHORIZATIONS, values.workAuthorization)
                : ""
            }
          />
        </SummarySection>

        <SummarySection title={t("onboarding.reviewCv")} onEdit={() => onEdit(4)}>
          {resume ? (
            <div className="flex items-center gap-3 sm:col-span-2">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <FileText className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-navy-900">{resume.fileName}</p>
                <p className="text-xs text-slate-500">{formatBytes(resume.fileSize)}</p>
              </div>
              <a
                href={`/api/resumes/${resume.id}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-medium text-brand-600 hover:underline"
              >
                {t("onboarding.viewFile")}
              </a>
            </div>
          ) : (
            <div className="sm:col-span-2">
              <Alert variant="warning">{t("onboarding.resumeRequired")}</Alert>
            </div>
          )}
        </SummarySection>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="mt-0.5 size-4 shrink-0 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              aria-invalid={Boolean(errors.consent)}
              {...form.register("consent")}
            />
            <span className="text-sm leading-relaxed text-slate-600">
              {t("onboarding.consentLabel")}{" "}
              <Link
                href="/privacy"
                target="_blank"
                onClick={(event) => event.stopPropagation()}
                className="font-medium text-brand-600 underline-offset-2 hover:underline"
              >
                {t("footer.privacy")}
              </Link>
            </span>
          </label>
          {errors.consent?.message && (
            <p className="mt-2 text-xs font-medium text-rose-600">{errors.consent.message}</p>
          )}
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-slate-500">
            <ShieldCheck className="mt-px size-3.5 shrink-0 text-slate-400" aria-hidden />
            {t("onboarding.consentHint")}
          </p>
        </div>

        <p className="text-xs leading-relaxed text-slate-500">{t("onboarding.reviewNote")}</p>
      </div>
    </StepSection>
  );
}

function SummarySection({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <h3 className="text-sm font-semibold text-navy-900">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
        >
          <Pencil className="size-3" aria-hidden />
          {t("common.edit")}
        </button>
      </div>
      <dl className="grid gap-x-6 gap-y-3 px-4 py-4 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

function SummaryRow({
  label,
  value,
  wide = false,
}: {
  label: string;
  value?: string;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-line break-words text-sm text-navy-900">
        {value && value.trim().length > 0 ? value : "—"}
      </dd>
    </div>
  );
}
