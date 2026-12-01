"use client";

import { Briefcase } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";

import { useI18n } from "@/components/providers/i18n-provider";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { StepSection } from "@/components/onboarding/step-section";
import type { OnboardingFormValues } from "@/types/onboarding";

export function ProfessionalStep({ form }: { form: UseFormReturn<OnboardingFormValues> }) {
  const { t } = useI18n();
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <StepSection
      icon={Briefcase}
      title={t("onboarding.professionalTitle")}
      subtitle={t("onboarding.professionalSubtitle")}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t("onboarding.experience")}
          htmlFor="experience"
          error={errors.experience?.message}
          className="sm:col-span-2"
        >
          <Textarea
            id="experience"
            rows={5}
            placeholder={t("onboarding.experiencePlaceholder")}
            aria-invalid={Boolean(errors.experience)}
            {...register("experience")}
          />
        </Field>

        <Field
          label={t("onboarding.previousPositions")}
          htmlFor="previousPositions"
          error={errors.previousPositions?.message}
        >
          <Input
            id="previousPositions"
            placeholder={t("onboarding.previousPositionsPlaceholder")}
            aria-invalid={Boolean(errors.previousPositions)}
            {...register("previousPositions")}
          />
        </Field>

        <Field
          label={t("onboarding.years")}
          htmlFor="yearsOfExperience"
          error={errors.yearsOfExperience?.message}
        >
          <Input
            id="yearsOfExperience"
            type="number"
            min={0}
            max={70}
            inputMode="numeric"
            placeholder={t("onboarding.yearsPlaceholder")}
            aria-invalid={Boolean(errors.yearsOfExperience)}
            {...register("yearsOfExperience")}
          />
        </Field>

        <Field
          label={t("onboarding.education")}
          htmlFor="education"
          error={errors.education?.message}
          className="sm:col-span-2"
        >
          <Textarea
            id="education"
            rows={2}
            placeholder={t("onboarding.educationPlaceholder")}
            aria-invalid={Boolean(errors.education)}
            {...register("education")}
          />
        </Field>

        <Field
          label={t("onboarding.skills")}
          htmlFor="skills"
          hint={t("onboarding.listHint")}
          error={errors.skills?.message}
          className="sm:col-span-2"
        >
          <Textarea
            id="skills"
            rows={3}
            placeholder={t("onboarding.skillsPlaceholder")}
            aria-invalid={Boolean(errors.skills)}
            {...register("skills")}
          />
        </Field>
      </div>
    </StepSection>
  );
}
