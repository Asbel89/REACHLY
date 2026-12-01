"use client";

import { TriangleAlert } from "lucide-react";
import { useEffect } from "react";

import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useI18n();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-rose-50 text-rose-500 ring-1 ring-rose-100">
        <TriangleAlert className="size-6" aria-hidden />
      </span>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-navy-900">
        {t("errors.pageErrorTitle")}
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">
        {t("errors.pageErrorBody")}
      </p>
      <div className="mt-7">
        <Button type="button" size="sm" onClick={() => reset()}>
          {t("common.tryAgain")}
        </Button>
      </div>
    </div>
  );
}
