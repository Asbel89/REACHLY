"use client";

import { Globe } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { setLocaleAction } from "@/actions/locale";
import { useI18n } from "@/components/providers/i18n-provider";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({
  className,
  compact = false,
  tone = "default",
}: {
  className?: string;
  compact?: boolean;
  tone?: "default" | "light";
}) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const nextLocale = event.target.value;
    startTransition(async () => {
      await setLocaleAction(nextLocale);
      router.refresh();
    });
  }

  return (
    <label
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors",
        tone === "light"
          ? "border-white/20 bg-white/5 text-white/90 hover:bg-white/10"
          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
        pending && "opacity-60",
        className,
      )}
    >
      <Globe className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only">{t("common.language")}</span>
      <select
        value={locale}
        onChange={handleChange}
        disabled={pending}
        aria-label={t("common.language")}
        className={cn(
          "cursor-pointer appearance-none bg-transparent pr-0.5 text-xs font-semibold outline-none",
          tone === "light" ? "text-white" : "text-slate-700",
        )}
      >
        <option value="pt" className="text-slate-900">
          Português
        </option>
        <option value="en" className="text-slate-900">
          English
        </option>
      </select>
      {!compact && (
        <span className="text-[10px] uppercase tracking-wide opacity-50">
          {locale === "pt" ? "PT" : "EN"}
        </span>
      )}
    </label>
  );
}
