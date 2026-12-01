"use client";

import { UserRound } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";

import { useI18n } from "@/components/providers/i18n-provider";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { StepSection } from "@/components/onboarding/step-section";
import type { OnboardingFormValues } from "@/types/onboarding";

export function PersonalStep({
  form,
  email,
}: {
  form: UseFormReturn<OnboardingFormValues>;
  email: string;
}) {
  const { t } = useI18n();
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <StepSection
      icon={UserRound}
      title={t("onboarding.personalTitle")}
      subtitle={t("onboarding.personalSubtitle")}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t("onboarding.fullName")}
          htmlFor="fullName"
          error={errors.fullName?.message}
          className="sm:col-span-2"
        >
          <Input
            id="fullName"
            autoComplete="name"
            aria-invalid={Boolean(errors.fullName)}
            {...register("fullName")}
          />
        </Field>

        <Field
          label={t("onboarding.email")}
          htmlFor="email"
          hint={t("onboarding.emailLocked")}
          className="sm:col-span-2"
        >
          <Input id="email" type="email" value={email} disabled readOnly />
        </Field>

        <Field
          label={t("onboarding.phone")}
          htmlFor="phone"
          error={errors.phone?.message}
        >
          <Input
            id="phone"
            type="tel"
            autoComplete="tel"
            placeholder={t("onboarding.phonePlaceholder")}
            aria-invalid={Boolean(errors.phone)}
            {...register("phone")}
          />
        </Field>

        <Field
          label={t("onboarding.whatsapp")}
          htmlFor="whatsapp"
          hint={t("onboarding.whatsappHint")}
          error={errors.whatsapp?.message}
        >
          <Input
            id="whatsapp"
            type="tel"
            placeholder={t("onboarding.phonePlaceholder")}
            aria-invalid={Boolean(errors.whatsapp)}
            {...register("whatsapp")}
          />
        </Field>

        <Field
          label={t("onboarding.location")}
          htmlFor="location"
          error={errors.location?.message}
          className="sm:col-span-2"
        >
          <Input
            id="location"
            autoComplete="address-level2"
            placeholder={t("onboarding.locationPlaceholder")}
            aria-invalid={Boolean(errors.location)}
            {...register("location")}
          />
        </Field>

        <Field
          label={t("onboarding.eircode")}
          htmlFor="eircode"
          optional={t("common.optional")}
          error={errors.eircode?.message}
        >
          <Input
            id="eircode"
            placeholder={t("onboarding.eircodePlaceholder")}
            aria-invalid={Boolean(errors.eircode)}
            {...register("eircode")}
          />
        </Field>
      </div>
    </StepSection>
  );
}
