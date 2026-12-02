import {
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  ClipboardList,
  FileText,
  Inbox,
  Lock,
  MapPin,
  Send,
  ShieldCheck,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingHeader } from "@/components/marketing/header";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getI18n } from "@/lib/i18n/server";

export default async function HomePage() {
  const { t } = await getI18n();

  const steps = [
    { icon: UserPlus, title: t("landing.steps.register.title"), body: t("landing.steps.register.description") },
    { icon: Upload, title: t("landing.steps.upload.title"), body: t("landing.steps.upload.description") },
    { icon: Send, title: t("landing.steps.apply.title"), body: t("landing.steps.apply.description") },
    {
      icon: ClipboardList,
      title: t("landing.steps.track.title"),
      body: t("landing.steps.track.description"),
    },
  ];

  const benefits = [
    {
      icon: MapPin,
      title: t("landing.benefits.ireland.title"),
      body: t("landing.benefits.ireland.description"),
    },
    {
      icon: UserCheck,
      title: t("landing.benefits.reviewed.title"),
      body: t("landing.benefits.reviewed.description"),
    },
    {
      icon: FileText,
      title: t("landing.benefits.transparency.title"),
      body: t("landing.benefits.transparency.description"),
    },
    {
      icon: ShieldCheck,
      title: t("landing.benefits.privacy.title"),
      body: t("landing.benefits.privacy.description"),
    },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader />

      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-slate-100 bg-slate-50/70">
          <div
            className="pointer-events-none absolute inset-0 bg-grid-subtle opacity-40"
            style={{
              maskImage: "radial-gradient(ellipse at 70% 30%, black, transparent 70%)",
              WebkitMaskImage: "radial-gradient(ellipse at 70% 30%, black, transparent 70%)",
            }}
            aria-hidden
          />
          <div className="container-page relative grid items-center gap-14 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
            <div className="max-w-xl">
              <Badge variant="outline" className="gap-1.5 bg-white/80 px-2.5 py-1 text-[11px] text-navy-700">
                <MapPin className="size-3 text-brand-600" aria-hidden />
                {t("landing.badge")}
              </Badge>

              <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.08] tracking-tight text-navy-900 sm:text-5xl">
                {t("landing.heroTitle")}
              </h1>
              <p className="mt-5 text-pretty text-base leading-relaxed text-slate-600 sm:text-lg">
                {t("landing.heroSubtitle")}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/register" className={buttonVariants({ size: "lg" })}>
                  {t("landing.heroPrimary")}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/#how-it-works"
                  className={buttonVariants({ variant: "secondary", size: "lg" })}
                >
                  {t("landing.heroSecondary")}
                </Link>
              </div>

              <p className="mt-5 flex max-w-md items-start gap-2 text-xs leading-relaxed text-slate-500">
                <ShieldCheck className="mt-px size-3.5 shrink-0 text-slate-400" aria-hidden />
                {t("landing.trustNote")}
              </p>

              <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
                {[t("landing.benefits.privacy.title"), t("landing.benefits.reviewed.title"), t("landing.benefits.transparency.title")].map(
                  (item) => (
                    <li key={item} className="inline-flex items-center gap-1.5">
                      <Check className="size-3.5 text-brand-600" aria-hidden />
                      {item}
                    </li>
                  ),
                )}
              </ul>
            </div>

            <HeroPreview />
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-20 py-20">
          <div className="container-page">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight text-navy-900 sm:text-3xl">
                {t("landing.howTitle")}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{t("landing.howSubtitle")}</p>
            </div>

            <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step, index) => (
                <li
                  key={step.title}
                  className="group relative rounded-xl border border-slate-200 bg-white p-5 shadow-card transition-colors hover:border-slate-300"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex size-10 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
                      <step.icon className="size-5" aria-hidden />
                    </span>
                    <span className="text-xs font-semibold text-slate-300">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-navy-900">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{step.body}</p>
                </li>
              ))}
            </ol>

            <div className="mt-8 aspect-video overflow-hidden rounded-2xl border border-slate-200 bg-navy-900 shadow-card">
              <video
                aria-label="REACHLY FILM"
                className="h-full w-full"
                controls
                playsInline
                preload="metadata"
                src="/como%20funciona/REACHLY%20FILM.mp4"
              />
            </div>
          </div>
        </section>

        <section id="benefits" className="scroll-mt-20 border-y border-slate-100 bg-slate-50/70 py-20">
          <div className="container-page">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight text-navy-900 sm:text-3xl">
                {t("landing.benefitsTitle")}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {t("landing.benefitsSubtitle")}
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {benefits.map((benefit) => (
                <div
                  key={benefit.title}
                  className="rounded-xl border border-slate-200 bg-white p-6 shadow-card"
                >
                  <div className="flex size-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <benefit.icon className="size-5" aria-hidden />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-navy-900">{benefit.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{benefit.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-20">
          <div className="container-page grid items-center gap-12 lg:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                {t("landing.visibilityTitle")}
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-navy-900 sm:text-3xl">
                {t("landing.processTitle")}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {t("landing.processSubtitle")}
              </p>
              <ul className="mt-6 space-y-3">
                {[t("landing.processPoints.one"), t("landing.processPoints.two"), t("landing.processPoints.three")].map(
                  (point) => (
                    <li key={point} className="flex items-start gap-3 text-sm text-slate-600">
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                        <Check className="size-3" aria-hidden />
                      </span>
                      {point}
                    </li>
                  ),
                )}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
              <h3 className="text-sm font-semibold text-navy-900">{t("landing.visibilityTitle")}</h3>
              <ul className="mt-5 divide-y divide-slate-100">
                <VisibilityRow icon={UserCheck} text={t("landing.visibilityYou")} />
                <VisibilityRow icon={ShieldCheck} text={t("landing.visibilityTeam")} />
                <VisibilityRow icon={Building2} text={t("landing.visibilityCompanies")} />
              </ul>
              <div className="mt-6 flex items-start gap-2.5 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">
                <Lock className="mt-0.5 size-3.5 shrink-0 text-slate-400" aria-hidden />
                {t("landing.heroCardNote")}
              </div>
            </div>
          </div>
        </section>

        <section className="pb-20">
          <div className="container-page">
            <div className="relative overflow-hidden rounded-2xl bg-navy-900 px-6 py-12 sm:px-10 sm:py-14">
              <div
                className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full border border-white/10"
                aria-hidden
              />
              <div
                className="pointer-events-none absolute -bottom-32 -left-10 size-80 rounded-full border border-white/10"
                aria-hidden
              />
              <div className="relative max-w-2xl">
                <div className="flex size-10 items-center justify-center rounded-lg bg-white/10 text-white">
                  <Briefcase className="size-5" aria-hidden />
                </div>
                <h2 className="mt-5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  {t("landing.ctaTitle")}
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-navy-100">
                  {t("landing.ctaSubtitle")}
                </p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <Link href="/register" className={buttonVariants({ variant: "light", size: "lg" })}>
                    {t("landing.ctaButton")}
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex h-11 items-center justify-center rounded-lg border border-white/20 px-5 text-sm font-medium text-white transition-colors hover:bg-white/10"
                  >
                    {t("landing.secondaryCta")}
                  </Link>
                </div>
                <p className="mt-5 text-xs leading-relaxed text-navy-200/80">{t("landing.disclaimer")}</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}

function HeroPreview() {
  return <PreviewShell />;
}

async function PreviewShell() {
  const { t } = await getI18n();

  const rows: {
    icon: LucideIcon;
    label: string;
    state: "done" | "next" | "pending";
  }[] = [
    { icon: FileText, label: t("landing.heroSteps.prepared"), state: "done" },
    { icon: ShieldCheck, label: t("landing.heroSteps.reviewed"), state: "done" },
    { icon: Send, label: t("landing.heroSteps.submitted"), state: "next" },
    { icon: Inbox, label: t("landing.heroSteps.response"), state: "pending" },
  ];

  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="absolute -inset-4 rounded-3xl bg-white/70 shadow-[0_24px_80px_-40px_rgba(11,31,58,0.35)] ring-1 ring-slate-200/60" aria-hidden />
      <div className="relative rounded-2xl border border-slate-200 bg-white p-5 shadow-pop sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-md bg-navy-900 text-white">
              <ClipboardList className="size-3.5" aria-hidden />
            </span>
            <div>
              <p className="text-xs font-semibold text-navy-900">{t("landing.heroCardTitle")}</p>
              <p className="text-[11px] text-slate-400">{t("landing.heroCardSubtitle")}</p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
            {t("landing.previewBadge")}
          </span>
        </div>

        <div className="mt-6 space-y-1">
          {rows.map((row, index) => (
            <div key={row.label} className="relative flex items-start gap-3 pb-5 last:pb-0">
              {index < rows.length - 1 && (
                <span className="absolute left-[15px] top-8 h-[calc(100%-24px)] w-px bg-slate-200" aria-hidden />
              )}
              <span
                className={
                  row.state === "done"
                    ? "relative flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100"
                    : row.state === "next"
                      ? "relative flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600 ring-1 ring-brand-200"
                      : "relative flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-50 text-slate-400 ring-1 ring-slate-200"
                }
              >
                <row.icon className="size-3.5" aria-hidden />
              </span>
              <div className="flex min-w-0 flex-1 items-center justify-between gap-3 pt-1.5">
                <p
                  className={
                    row.state === "done" || row.state === "next"
                      ? "text-sm font-medium text-navy-900"
                      : "text-sm font-medium text-slate-400"
                  }
                >
                  {row.label}
                </p>
                {row.state === "done" ? (
                  <Check className="size-4 text-emerald-500" aria-hidden />
                ) : row.state === "next" ? (
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-brand-600">
                    <span className="size-1.5 rounded-full bg-brand-500" aria-hidden />
                    {t("landing.heroSteps.next")}
                  </span>
                ) : (
                  <Lock className="size-3.5 text-slate-300" aria-hidden />
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-2 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-slate-400" aria-hidden />
          {t("landing.heroCardNote")}
        </div>
      </div>
    </div>
  );
}

function VisibilityRow({
  icon: Icon,
  text,
}: {
  icon: LucideIcon;
  text: string;
}) {
  return (
    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-navy-700 ring-1 ring-slate-100">
        <Icon className="size-4" aria-hidden />
      </span>
      <p className="pt-1.5 text-sm leading-relaxed text-slate-600">{text}</p>
    </li>
  );
}
