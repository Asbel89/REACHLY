import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/ui/logo";
import { getI18n } from "@/lib/i18n/server";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();

  const points = [t("auth.panelPoint1"), t("auth.panelPoint2"), t("auth.panelPoint3")];

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy-900 p-10 lg:flex xl:p-14">
        <div
          className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full border border-white/10"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-32 -left-20 size-96 rounded-full border border-white/10"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
            backgroundSize: "40px 40px",
            maskImage: "radial-gradient(ellipse at 20% 20%, black, transparent 70%)",
            WebkitMaskImage: "radial-gradient(ellipse at 20% 20%, black, transparent 70%)",
          }}
          aria-hidden
        />

        <div className="relative">
          <Logo tone="light" href="/" />
        </div>

        <div className="relative max-w-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-300">
            {t("auth.loginEyebrow")}
          </p>
          <h2 className="mt-3 text-2xl font-semibold leading-tight tracking-tight text-white">
            {t("auth.panelTitle")}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-navy-200">{t("auth.panelBody")}</p>
          <ul className="mt-8 space-y-3">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-sm text-navy-100">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-brand-300">
                  <Check className="size-3" aria-hidden />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative flex items-start gap-2 text-xs leading-relaxed text-navy-300">
          <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden />
          {t("auth.secureNote")}
        </p>
      </aside>

      <main className="flex min-h-screen flex-col">
        <header className="flex h-16 items-center justify-between gap-3 border-b border-slate-100 px-4 sm:px-8 lg:justify-end lg:border-0">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <Link
              href="/"
              className="hidden items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-navy-900 sm:inline-flex"
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              {t("common.backToSite")}
            </Link>
          </div>
        </header>

        <div className="flex flex-1 items-center justify-center px-4 pb-10 pt-4 sm:px-8 sm:pt-8">
          <div className="w-full max-w-md animate-fade-in">{children}</div>
        </div>

        <footer className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 pb-6 text-center text-xs text-slate-400">
          <span>© {new Date().getFullYear()} Reachly</span>
          <span aria-hidden>·</span>
          <Link href="/privacy" className="hover:text-navy-900">
            {t("footer.privacy")}
          </Link>
          <span aria-hidden>·</span>
          <Link href="/terms" className="hover:text-navy-900">
            {t("footer.terms")}
          </Link>
        </footer>
      </main>
    </div>
  );
}
