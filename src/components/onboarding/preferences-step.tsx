"use client";

import { SlidersHorizontal } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";

import { useI18n } from "@/components/providers/i18n-provider";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { StepSection } from "@/components/onboarding/step-section";
import {
  AVAILABILITY_OPTIONS,
  EMPLOYMENT_TYPES,
  ENGLISH_LEVELS,
  WORK_AUTHORIZATIONS,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { EmploymentType } from "@/types/db";
import type { OnboardingFormValues } from "@/types/onboarding";

export function PreferencesStep({ form }: { form: UseFormReturn<OnboardingFormValues> }) {
  const { t } = useI18n();
  const {
    register,
    watch,
    setValue,
    clearErrors,
    formState: { errors },
  } = form;

  const selected = watch("employmentTypes") ?? [];

  function toggleEmploymentType(value: EmploymentType) {
    const next = selected.includes(value)
      ? selected.filter((item) => item !== value)
      : [...selected, value];
    setValue("employmentTypes", next);
    clearErrors("employmentTypes");
  }

  return (
    <StepSection
      icon={SlidersHorizontal}
      title={t("onboarding.preferencesTitle")}
      subtitle={t("onboarding.preferencesSubtitle")}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t("onboarding.preferredPositions")}
          htmlFor="preferredPositions"
          hint={t("onboarding.listHint")}
          error={errors.preferredPositions?.message}
          className="sm:col-span-2"
        >
          <Input
            id="preferredPositions"
            placeholder={t("onboarding.preferredPositionsPlaceholder")}
            aria-invalid={Boolean(errors.preferredPositions)}
            {...register("preferredPositions")}
          />
        </Field>

        <Field
          label={t("onboarding.preferredIndustries")}
          htmlFor="preferredIndustries"
          hint={t("onboarding.listHint")}
          error={errors.preferredIndustries?.message}
          className="sm:col-span-2"
        >
          <Input
            id="preferredIndustries"
            placeholder={t("onboarding.preferredIndustriesPlaceholder")}
            aria-invalid={Boolean(errors.preferredIndustries)}
            {...register("preferredIndustries")}
          />
        </Field>

        <fieldset className="sm:col-span-2">
          <legend className="text-sm font-medium text-navy-900">
            {t("onboarding.employmentTypes")}
          </legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {EMPLOYMENT_TYPES.map((option) => {
              const active = selected.includes(option.value);
              return (
                <label
                  key={option.value}
                  className={cn(
                    "flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm transition-colors",
                    active
                      ? "border-brand-500 bg-brand-50/50 text-navy-900"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50",
                  )}
                >
                  <input
                    type="checkbox"
                    className="size-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                    checked={active}
                    onChange={() => toggleEmploymentType(option.value)}
                  />
                  {t(option.labelKey)}
                </label>
              );
            })}
          </div>
          {errors.employmentTypes?.message && (
            <p className="mt-1.5 text-xs font-medium text-rose-600">
              {errors.employmentTypes.message}
            </p>
          )}
        </fieldset>

        <Field
          label={t("onboarding.englishLevel")}
          htmlFor="englishLevel"
          error={errors.englishLevel?.message}
        >
          <Select
            id="englishLevel"
            aria-invalid={Boolean(errors.englishLevel)}
            {...register("englishLevel")}
          >
            <option value="">{t("common.selectPlaceholder")}</option>
            {ENGLISH_LEVELS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.labelKey)}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label={t("onboarding.availability")}
          htmlFor="availability"
          error={errors.availability?.message}
        >
          <Select
            id="availability"
            aria-invalid={Boolean(errors.availability)}
            {...register("availability")}
          >
            <option value="">{t("common.selectPlaceholder")}</option>
            {AVAILABILITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.labelKey)}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label={t("onboarding.workAuthorization")}
          htmlFor="workAuthorization"
          error={errors.workAuthorization?.message}
          className="sm:col-span-2"
        >
          <Select
            id="workAuthorization"
            aria-invalid={Boolean(errors.workAuthorization)}
            {...register("workAuthorization")}
          >
            <option value="">{t("common.selectPlaceholder")}</option>
            {WORK_AUTHORIZATIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.labelKey)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </StepSection>
  );
}
