"use client";

import { ArrowRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { LanguageSwitcher } from "@/components/language-switcher";
import { useI18n } from "@/components/providers/i18n-provider";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

export function MarketingHeader() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  const links = [
    { href: "/#how-it-works", label: t("nav.howItWorks") },
    { href: "/#benefits", label: t("nav.benefits") },
    { href: "/contact", label: t("nav.contact") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />

        <nav className="hidden items-center gap-7 md:flex" aria-label="Main">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-slate-600 transition-colors hover:text-navy-900"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <LanguageSwitcher className="mr-1" />
          <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            {t("nav.login")}
          </Link>
          <Link href="/register" className={buttonVariants({ size: "sm" })}>
            {t("nav.createAccount")}
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 md:hidden"
          aria-expanded={open}
          aria-label={open ? t("common.close") : t("common.menu")}
        >
          {open ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
      </div>

      <div
        className={cn(
          "border-t border-slate-100 bg-white px-4 pb-4 pt-2 md:hidden",
          open ? "block" : "hidden",
        )}
      >
        <nav className="flex flex-col" aria-label="Mobile">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="rounded-lg px-2 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <LanguageSwitcher />
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              {t("nav.login")}
            </Link>
            <Link
              href="/register"
              onClick={() => setOpen(false)}
              className={buttonVariants({ size: "sm" })}
            >
              {t("nav.createAccount")}
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
