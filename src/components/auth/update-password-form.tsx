"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { updatePasswordAction } from "@/actions/auth";
import { AuthHeading } from "@/components/auth/auth-heading";
import { PasswordInput } from "@/components/auth/password-input";
import { useI18n } from "@/components/providers/i18n-provider";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { createUpdatePasswordSchema, type UpdatePasswordValues } from "@/lib/validations/auth";

export function UpdatePasswordForm() {
  const { t } = useI18n();
  const schema = useMemo(() => createUpdatePasswordSchema(t), [t]);
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UpdatePasswordValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("password", values.password);
      formData.set("confirmPassword", values.confirmPassword);
      const result = await updatePasswordAction(formData);
      if (result?.error) setServerError(result.error);
      if (result?.success) setSuccess(result.success);
    });
  });

  if (success) {
    return (
      <div>
        <AuthHeading title={t("auth.updateTitle")} subtitle={t("auth.updateSubtitle")} />
        <Alert variant="success">{success}</Alert>
        <Link href="/dashboard" className={buttonVariants({ className: "mt-6 w-full" })}>
          {t("common.goToDashboard")}
        </Link>
      </div>
    );
  }

  return (
    <div>
      <AuthHeading title={t("auth.updateTitle")} subtitle={t("auth.updateSubtitle")} />

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {serverError && <Alert variant="error">{serverError}</Alert>}

        <Field
          label={t("auth.newPassword")}
          htmlFor="password"
          hint={t("auth.passwordHint")}
          error={errors.password?.message}
        >
          <PasswordInput
            id="password"
            autoComplete="new-password"
            aria-invalid={Boolean(errors.password)}
            {...register("password")}
          />
        </Field>

        <Field
          label={t("auth.confirmPassword")}
          htmlFor="confirmPassword"
          error={errors.confirmPassword?.message}
        >
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            aria-invalid={Boolean(errors.confirmPassword)}
            {...register("confirmPassword")}
          />
        </Field>

        <Button type="submit" loading={pending} className="w-full">
          {pending ? t("auth.updating") : t("auth.updateButton")}
        </Button>
      </form>
    </div>
  );
}
