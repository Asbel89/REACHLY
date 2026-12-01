"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { loginAction } from "@/actions/auth";
import { AuthHeading } from "@/components/auth/auth-heading";
import { PasswordInput } from "@/components/auth/password-input";
import { useI18n } from "@/components/providers/i18n-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createLoginSchema, type LoginValues } from "@/lib/validations/auth";

export function LoginForm({
  nextPath,
  initialError,
}: {
  nextPath?: string;
  initialError?: string;
}) {
  const { t } = useI18n();
  const schema = useMemo(() => createLoginSchema(t), [t]);
  const [serverError, setServerError] = useState<string | null>(initialError ?? null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("email", values.email);
      formData.set("password", values.password);
      if (nextPath) formData.set("next", nextPath);

      const result = await loginAction(formData);
      if (result?.error) setServerError(result.error);
    });
  });

  return (
    <div>
      <AuthHeading title={t("auth.loginTitle")} subtitle={t("auth.loginSubtitle")} />

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {serverError && <Alert variant="error">{serverError}</Alert>}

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

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="text-sm font-medium text-navy-900">
              {t("auth.password")}
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline"
            >
              {t("auth.forgotLink")}
            </Link>
          </div>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder={t("auth.passwordPlaceholder")}
            aria-invalid={Boolean(errors.password)}
            {...register("password")}
          />
          {errors.password?.message && (
            <p className="text-xs font-medium text-rose-600">{errors.password.message}</p>
          )}
        </div>

        <Button type="submit" loading={pending} className="w-full">
          {pending ? t("auth.signingIn") : t("auth.loginButton")}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        {t("auth.noAccount")}{" "}
        <Link href="/register" className="font-medium text-brand-600 hover:underline">
          {t("auth.registerButton")}
        </Link>
      </p>
    </div>
  );
}
