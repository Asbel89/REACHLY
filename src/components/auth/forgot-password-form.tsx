"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { forgotPasswordAction } from "@/actions/auth";
import { AuthHeading } from "@/components/auth/auth-heading";
import { useI18n } from "@/components/providers/i18n-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  createForgotPasswordSchema,
  type ForgotPasswordValues,
} from "@/lib/validations/auth";

export function ForgotPasswordForm() {
  const { t } = useI18n();
  const schema = useMemo(() => createForgotPasswordSchema(t), [t]);
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    setSuccess(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("email", values.email);
      const result = await forgotPasswordAction(formData);
      if (result?.error) setServerError(result.error);
      if (result?.success) setSuccess(result.success);
    });
  });

  return (
    <div>
      <AuthHeading title={t("auth.forgotTitle")} subtitle={t("auth.forgotSubtitle")} />

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {serverError && <Alert variant="error">{serverError}</Alert>}
        {success && <Alert variant="success">{success}</Alert>}

        <Field label={t("auth.email")} htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={t("auth.emailPlaceholder")}
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
          />
        </Field>

        <Button type="submit" loading={pending} className="w-full">
          {pending ? t("auth.sending") : t("auth.forgotButton")}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        <Link href="/login" className="font-medium text-brand-600 hover:underline">
          {t("auth.backToLogin")}
        </Link>
      </p>
    </div>
  );
}
