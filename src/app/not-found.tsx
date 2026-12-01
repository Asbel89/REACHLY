import { FileQuestion } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { getI18n } from "@/lib/i18n/server";

export default async function NotFound() {
  const { t } = await getI18n();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-white text-slate-400 shadow-sm ring-1 ring-slate-200">
        <FileQuestion className="size-6" aria-hidden />
      </span>
      <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-brand-600">
        404
      </p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-900">
        {t("errors.pageNotFoundTitle")}
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">
        {t("errors.pageNotFoundBody")}
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
        <Link href="/" className={buttonVariants({ variant: "primary", size: "sm" })}>
          {t("common.goHome")}
        </Link>
        <Link
          href="/dashboard"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          {t("common.goToDashboard")}
        </Link>
      </div>
    </div>
  );
}
