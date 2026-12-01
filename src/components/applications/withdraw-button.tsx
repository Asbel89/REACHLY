"use client";

import { AlertTriangle, Ban } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { withdrawApplicationAction } from "@/actions/applications";
import { useI18n } from "@/components/providers/i18n-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function WithdrawApplicationButton({
  applicationId,
  canWithdraw,
}: {
  applicationId: string;
  canWithdraw: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!canWithdraw) return null;

  function withdraw() {
    setError(null);
    startTransition(async () => {
      const result = await withdrawApplicationAction(applicationId);
      if (result.error) {
        setError(result.error);
        return;
      }
      setConfirming(false);
      router.refresh();
    });
  }

  return (
    <div className="w-full sm:w-auto">
      {!confirming ? (
        <Button
          type="button"
          variant="danger"
          size="sm"
          onClick={() => setConfirming(true)}
        >
          <Ban className="size-3.5" aria-hidden />
          {t("applications.withdraw")}
        </Button>
      ) : (
        <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3">
          <p className="flex items-start gap-2 text-xs font-semibold text-rose-800">
            <AlertTriangle className="mt-px size-4 shrink-0" aria-hidden />
            {t("applications.withdrawTitle")}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-rose-700">
            {t("applications.withdrawBody")}
          </p>
          {error && (
            <div className="mt-2">
              <Alert variant="error">{error}</Alert>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="danger"
              size="sm"
              loading={pending}
              onClick={withdraw}
            >
              {pending ? t("applications.withdrawing") : t("applications.withdrawConfirm")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => {
                setConfirming(false);
                setError(null);
              }}
            >
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
