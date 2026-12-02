"use client";

import { Briefcase, Check, CheckCircle2, ClipboardCheck, FileText, SlidersHorizontal, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { saveOnboardingDraft, submitOnboarding } from "@/actions/onboarding";
import { useI18n } from "@/components/providers/i18n-provider";
import { CvStep } from "@/components/onboarding/cv-step";
import { PersonalStep } from "@/components/onboarding/personal-step";
import { PreferencesStep } from "@/components/onboarding/preferences-step";
import { ProfessionalStep } from "@/components/onboarding/professional-step";
import { ReviewStep } from "@/components/onboarding/review-step";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { stepSchema } from "@/lib/validations/onboarding";
import { cn } from "@/lib/utils";
import type {
  Availability,
  EmploymentType,
  EnglishLevel,
  WorkAuthorization,
} from "@/types/db";
import type {
  OnboardingFormValues,
  OnboardingInitialData,
  OnboardingPayload,
  OnboardingStep,
  ResumeInfo,
} from "@/types/onboarding";

export function OnboardingWizard({ initial }: { initial: OnboardingInitialData }) {
  const { t } = useI18n();
  const router = useRouter();
  const form = useForm<OnboardingFormValues>({ defaultValues: initial.formValues });
  const [step, setStep] = useState<OnboardingStep>(1);
  const [maxStep, setMaxStep] = useState<OnboardingStep>(initial.isEdit ? 5 : 1);
  const [resume, setResume] = useState<ResumeInfo | null>(initial.resume);
  const [completed, setCompleted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const steps = [
    { number: 1 as const, label: t("onboarding.steps.personal"), icon: UserRound },
    { number: 2 as const, label: t("onboarding.steps.professional"), icon: Briefcase },
    { number: 3 as const, label: t("onboarding.steps.preferences"), icon: SlidersHorizontal },
    { number: 4 as const, label: t("onboarding.steps.cv"), icon: FileText },
    { number: 5 as const, label: t("onboarding.steps.review"), icon: ClipboardCheck },
  ];

  const currentStep = steps.find((item) => item.number === step) ?? steps[0];

  function validateCurrentStep(targetStep: OnboardingStep): boolean {
    form.clearErrors();
    const parsed = stepSchema(targetStep, t).safeParse(form.getValues());

    if (parsed.success) return true;

    const seen = new Set<string>();
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (typeof field === "string" && !seen.has(field)) {
        seen.add(field);
        form.setError(field as keyof OnboardingFormValues, {
          type: "validate",
          message: issue.message,
        });
      }
    }
    return false;
  }

  function buildPayload(values: OnboardingFormValues): OnboardingPayload {
    const years = values.yearsOfExperience.trim();

    return {
      fullName: values.fullName.trim(),
      phone: values.phone.trim(),
      whatsapp: values.whatsapp.trim(),
      location: values.location.trim(),
      eircode: values.eircode.trim(),
      experience: values.experience.trim(),
      previousPositions: values.previousPositions.trim(),
      yearsOfExperience: years.length > 0 ? Number(years) : null,
      education: values.education.trim(),
      skills: values.skills.trim(),
      preferredPositions: values.preferredPositions.trim(),
      preferredIndustries: values.preferredIndustries.trim(),
      employmentTypes: values.employmentTypes as EmploymentType[],
      englishLevel: (values.englishLevel || null) as EnglishLevel | null,
      availability: (values.availability || null) as Availability | null,
      workAuthorization: (values.workAuthorization || null) as WorkAuthorization | null,
      consent: Boolean(values.consent),
    };
  }

  function advance() {
    setSaved(false);
    setServerError(null);

    if (step === 4) {
      if (!resume) {
        setServerError(t("validation.resumeRequired"));
        return;
      }
      setStep(5);
      setMaxStep((current) => (current < 5 ? 5 : current));
      return;
    }

    if (!validateCurrentStep(step)) return;

    const payload = buildPayload(form.getValues());
    startTransition(async () => {
      const result = await saveOnboardingDraft(payload, step);
      if (result.error) {
        setServerError(result.error);
        return;
      }
      const next = (step + 1) as OnboardingStep;
      setSaved(true);
      setStep(next);
      setMaxStep((current) => (current < next ? next : current));
    });
  }

  function finalize() {
    setSaved(false);
    setServerError(null);

    if (!validateCurrentStep(5)) return;

    if (!resume) {
      setServerError(t("validation.resumeRequired"));
      setStep(4);
      return;
    }

    const payload = buildPayload(form.getValues());
    startTransition(async () => {
      const result = await submitOnboarding(payload);
      if (result.error) {
        setServerError(result.error);
        return;
      }
      setCompleted(true);
      // STEP 3 — after completing the professional profile, go to plan selection.
      if (!initial.isEdit) router.push("/pricing");
    });
  }

  if (completed) {
    return (
      <div className="animate-fade-in rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card sm:p-12">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50">
          <CheckCircle2 className="size-7" aria-hidden />
        </span>
        <h2 className="mt-5 text-2xl font-semibold tracking-tight text-navy-900">
          {initial.isEdit ? t("onboarding.updatedTitle") : t("onboarding.successTitle")}
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-500">
          {initial.isEdit ? t("onboarding.updatedBody") : t("onboarding.successBody")}
        </p>
        <Link
          href={initial.isEdit ? "/dashboard/profile" : "/pricing"}
          className={buttonVariants({ className: "mt-7" })}
        >
          {initial.isEdit ? t("onboarding.backToProfile") : t("onboarding.goToDashboard")}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-medium text-slate-500">
            {t("onboarding.stepCount", { current: step, total: steps.length })}
          </p>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
            <currentStep.icon className="size-3.5 text-brand-600" aria-hidden />
            {currentStep.label}
          </p>
        </div>
        <ProgressBar value={(step / steps.length) * 100} className="mt-2.5" />

        <div className="mt-4 grid grid-cols-5 gap-1">
          {steps.map((item) => {
            const reachable = item.number <= maxStep && !pending;
            const isCurrent = item.number === step;
            const isComplete = item.number < step;

            return (
              <button
                key={item.number}
                type="button"
                disabled={!reachable}
                onClick={() => {
                  if (reachable) {
                    setStep(item.number);
                    setServerError(null);
                  }
                }}
                className={cn(
                  "group flex flex-col items-center gap-1.5 rounded-lg px-1 py-1 text-center transition-colors disabled:cursor-not-allowed",
                  reachable && !isCurrent && "hover:bg-slate-50",
                )}
                aria-current={isCurrent ? "step" : undefined}
              >
                <span
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full text-[11px] font-semibold ring-1 transition-colors",
                    isComplete
                      ? "bg-emerald-50 text-emerald-600 ring-emerald-200"
                      : isCurrent
                        ? "bg-navy-900 text-white ring-navy-900"
                        : reachable
                          ? "bg-white text-slate-500 ring-slate-200"
                          : "bg-slate-50 text-slate-300 ring-slate-100",
                  )}
                >
                  {isComplete ? <Check className="size-3.5" aria-hidden /> : item.number}
                </span>
                <span
                  className={cn(
                    "hidden w-full truncate text-[10px] font-medium sm:block",
                    isCurrent ? "text-navy-900" : "text-slate-400",
                  )}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (step === 5) finalize();
          else advance();
        }}
        className="rounded-2xl border border-slate-200 bg-white shadow-card"
        noValidate
      >
        {serverError && (
          <div className="px-5 pt-5 sm:px-7">
            <Alert variant="error">{serverError}</Alert>
          </div>
        )}

        <div className="p-5 sm:p-7">
          {step === 1 && <PersonalStep form={form} email={initial.formValues.email} />}
          {step === 2 && <ProfessionalStep form={form} />}
          {step === 3 && <PreferencesStep form={form} />}
          {step === 4 && <CvStep resume={resume} onUploaded={setResume} />}
          {step === 5 && (
            <ReviewStep
              form={form}
              resume={resume}
              onEdit={(target) => setStep(target)}
              isEdit={initial.isEdit}
            />
          )}
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="flex items-center gap-3">
            {step > 1 && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setServerError(null);
                  setStep((current) => (current - 1) as OnboardingStep);
                }}
                disabled={pending}
              >
                {t("common.back")}
              </Button>
            )}
            {saved && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                <CheckCircle2 className="size-3.5" aria-hidden />
                {t("onboarding.draftSaved")}
              </span>
            )}
          </div>

          <Button type="submit" loading={pending} disabled={pending}>
            {step === 5
              ? pending
                ? initial.isEdit
                  ? t("onboarding.editing")
                  : t("onboarding.finishing")
                : initial.isEdit
                  ? t("onboarding.editCta")
                  : t("onboarding.finishCta")
              : pending
                ? t("onboarding.savingDraft")
                : t("common.next")}
          </Button>
        </div>
      </form>
    </div>
  );
}
