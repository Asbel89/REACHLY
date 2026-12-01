"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { registerAction } from "@/actions/auth";
import { AuthHeading } from "@/components/auth/auth-heading";
import { PasswordInput } from "@/components/auth/password-input";
import { useI18n } from "@/components/providers/i18n-provider";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createRegisterSchema, type RegisterValues } from "@/lib/validations/auth";

export function RegisterForm() {
  const { t } = useI18n();
  const schema = useMemo(() => createRegisterSchema(t), [t]);
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("fullName", values.fullName);
      formData.set("email", values.email);
      formData.set("password", values.password);
      formData.set("confirmPassword", values.confirmPassword);

      const result = await registerAction(formData);
      if (result?.error) setServerError(result.error);
      if (result?.success) setConfirmation(result.success);
    });
  });

  if (confirmation) {
    return (
      <div>
        <AuthHeading title={t("auth.checkEmailTitle")} subtitle={t("auth.registerSubtitle")} />
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex size-10 items-center justify-center rounded-full bg-white text-emerald-600 shadow-sm">
            <MailCheck className="size-5" aria-hidden />
          </div>
          <p className="mt-3 text-sm leading-relaxed text-emerald-900">{confirmation}</p>
        </div>
        <Link href="/login" className={buttonVariants({ className: "mt-6 w-full" })}>
          {t("auth.loginButton")}
        </Link>
      </div>
    );
  }

  return (
    <div>
      <AuthHeading title={t("auth.registerTitle")} subtitle={t("auth.registerSubtitle")} />

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {serverError && <Alert variant="error">{serverError}</Alert>}

        <Field label={t("auth.fullName")} htmlFor="fullName" error={errors.fullName?.message}>
          <Input
            id="fullName"
            autoComplete="name"
            placeholder={t("auth.fullNamePlaceholder")}
            aria-invalid={Boolean(errors.fullName)}
            {...register("fullName")}
          />
        </Field>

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

        <Field
          label={t("auth.password")}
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
          {pending ? t("auth.creating") : t("auth.registerButton")}
        </Button>
      </form>

      <p className="mt-4 text-xs leading-relaxed text-slate-400">
        {t("auth.termsNote")}{" "}
        <Link href="/terms" className="text-slate-500 underline underline-offset-2 hover:text-navy-900">
          {t("footer.terms")}
        </Link>{" "}
        ·{" "}
        <Link href="/privacy" className="text-slate-500 underline underline-offset-2 hover:text-navy-900">
          {t("footer.privacy")}
        </Link>
      </p>

      <p className="mt-6 text-center text-sm text-slate-500">
        {t("auth.haveAccount")}{" "}
        <Link href="/login" className="font-medium text-brand-600 hover:underline">
          {t("auth.loginButton")}
        </Link>
      </p>
    </div>
  );
}
