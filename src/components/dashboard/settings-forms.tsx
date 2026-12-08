"use client";

import { ShieldCheck, ShieldOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import {
  changePasswordAction,
  grantConsentAction,
  updateContactAction,
  withdrawConsentAction,
} from "@/actions/settings";
import { PasswordInput } from "@/components/auth/password-input";
import { useI18n } from "@/components/providers/i18n-provider";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/i18n";

interface Feedback {
  error?: string;
  success?: string;
}

export function ContactSettingsForm({
  defaultValues,
}: {
  defaultValues: {
    fullName: string;
    phone: string;
    whatsapp: string;
    location: string;
    eircode: string;
  };
}) {
  const { t } = useI18n();
  const [feedback, setFeedback] = useState<Feedback>({});
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setFeedback({});
    startTransition(async () => {
      const result = await updateContactAction(formData);
      if (result.error) {
        setFeedback({ error: result.error });
        return;
      }
      setFeedback({ success: t("dashboard.settingsSaved") });
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {feedback.error && <Alert variant="error">{feedback.error}</Alert>}
      {feedback.success && <Alert variant="success">{feedback.success}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("settings.fullName")} htmlFor="settings-fullName" className="sm:col-span-2">
          <Input
            id="settings-fullName"
            name="fullName"
            defaultValue={defaultValues.fullName}
            autoComplete="name"
            required
          />
        </Field>
        <Field label={t("settings.phone")} htmlFor="settings-phone">
          <Input
            id="settings-phone"
            name="phone"
            type="tel"
            defaultValue={defaultValues.phone}
            autoComplete="tel"
            placeholder={t("onboarding.phonePlaceholder")}
          />
        </Field>
        <Field label={t("settings.whatsapp")} htmlFor="settings-whatsapp">
          <Input
            id="settings-whatsapp"
            name="whatsapp"
            type="tel"
            defaultValue={defaultValues.whatsapp}
            placeholder={t("onboarding.phonePlaceholder")}
          />
        </Field>
        <Field label={t("settings.location")} htmlFor="settings-location">
          <Input
            id="settings-location"
            name="location"
            defaultValue={defaultValues.location}
            autoComplete="address-level2"
            placeholder={t("onboarding.locationPlaceholder")}
          />
        </Field>
        <Field label={t("settings.eircode")} htmlFor="settings-eircode">
          <Input
            id="settings-eircode"
            name="eircode"
            defaultValue={defaultValues.eircode}
            placeholder={t("onboarding.eircodePlaceholder")}
          />
        </Field>
      </div>

      <Button type="submit" size="sm" loading={pending}>
        {pending ? t("common.saving") : t("settings.save")}
      </Button>
    </form>
  );
}

export function PasswordSettingsForm() {
  const { t } = useI18n();
  const [feedback, setFeedback] = useState<Feedback>({});
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setFeedback({});
    startTransition(async () => {
      const result = await changePasswordAction(formData);
      if (result.error) {
        setFeedback({ error: result.error });
        return;
      }
      form.reset();
      setFeedback({ success: t("dashboard.passwordUpdated") });
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {feedback.error && <Alert variant="error">{feedback.error}</Alert>}
      {feedback.success && <Alert variant="success">{feedback.success}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("settings.currentPassword")} htmlFor="settings-currentPassword">
          <PasswordInput
            id="settings-currentPassword"
            name="currentPassword"
            autoComplete="current-password"
            required
          />
        </Field>
        <div className="hidden sm:block" />
        <Field label={t("settings.newPassword")} htmlFor="settings-password">
          <PasswordInput
            id="settings-password"
            name="password"
            autoComplete="new-password"
            placeholder={t("auth.passwordHint")}
            required
            minLength={8}
          />
        </Field>
        <Field label={t("settings.confirmPassword")} htmlFor="settings-confirmPassword">
          <PasswordInput
            id="settings-confirmPassword"
            name="confirmPassword"
            autoComplete="new-password"
            required
            minLength={8}
          />
        </Field>
      </div>

      <Button type="submit" size="sm" loading={pending}>
        {pending ? t("auth.updating") : t("settings.changePassword")}
      </Button>
    </form>
  );
}

export function ConsentPanel({
  active,
  grantedAt,
  withdrawnAt,
}: {
  active: boolean;
  grantedAt: string | null;
  withdrawnAt: string | null;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>({});
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<{ error?: string; success?: boolean }>) {
    setFeedback({});
    startTransition(async () => {
      const result = await action();
      if (result.error) {
        setFeedback({ error: result.error });
        return;
      }
      setFeedback({
        success: active
          ? t("dashboard.consentWithdrawnMessage")
          : t("dashboard.consentGrantedMessage"),
      });
      setConfirming(false);
      router.refresh();
    });
  }

  const dateLabel = active
    ? grantedAt
      ? t("settings.consentActiveSince", { date: formatDate(grantedAt, locale) })
      : null
    : withdrawnAt
      ? t("settings.consentWithdrawnAt", { date: formatDate(withdrawnAt, locale) })
      : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={active ? "green" : "amber"}>
          {active ? t("admin.activeConsent") : t("admin.noActiveConsent")}
        </Badge>
        {dateLabel && <span className="text-xs text-slate-500">{dateLabel}</span>}
      </div>

      <p className="text-sm leading-relaxed text-slate-600">
        {active ? t("settings.consentSubtitle") : t("dashboard.withdrawConsentBody")}
      </p>

      {feedback.error && <Alert variant="error">{feedback.error}</Alert>}
      {feedback.success && <Alert variant="success">{feedback.success}</Alert>}

      {!confirming ? (
        active ? (
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => setConfirming(true)}
          >
            <ShieldOff className="size-3.5" aria-hidden />
            {t("settings.withdraw")}
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            onClick={() => setConfirming(true)}
          >
            <ShieldCheck className="size-3.5" aria-hidden />
            {t("settings.grant")}
          </Button>
        )
      ) : (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <p className="text-sm font-semibold text-navy-900">
            {active ? t("settings.withdrawConfirmTitle") : t("settings.grant")}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            {active ? t("settings.withdrawConfirmBody") : t("settings.grantConfirmBody")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant={active ? "danger" : "primary"}
              size="sm"
              loading={pending}
              onClick={() =>
                run(active ? withdrawConsentAction : grantConsentAction)
              }
            >
              {active ? t("dashboard.withdrawConsentConfirm") : t("settings.grant")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => setConfirming(false)}
            >
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
