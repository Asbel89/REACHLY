import { Loader2 } from "lucide-react";

import { getI18n } from "@/lib/i18n/server";

export default async function Loading() {
  const { t } = await getI18n();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
      <Loader2 className="size-6 animate-spin text-brand-600" aria-hidden />
      <p className="text-sm font-medium text-slate-500">{t("common.loading")}</p>
    </div>
  );
}
