import { Clock, HelpCircle, Mail, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";

import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingHeader } from "@/components/marketing/header";
import { Card, CardContent } from "@/components/ui/card";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: `${t("legal.contactTitle")} — Reachly` };
}

export default async function ContactPage() {
  const { t, dictionary } = await getI18n();
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "reachlyiesupport@gmail.com";
  const faq = dictionary.legal.contactFaq;

  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader />
      <main className="flex-1">
        <div className="container-narrow py-14 sm:py-16">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
            Reachly
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
            {t("legal.contactTitle")}
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-7 text-slate-600">
            {t("legal.contactIntro")}
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <Card>
              <CardContent className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <Mail className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                    {t("legal.contactEmailLabel")}
                  </p>
                  <a
                    href={`mailto:${email}`}
                    className="mt-1 block break-all text-sm font-semibold text-brand-700 hover:underline"
                  >
                    {email}
                  </a>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-slate-100">
                  <Clock className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                    {t("legal.contactResponseTime")}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    {t("legal.contactResponseTime")}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="mt-10 rounded-xl border border-slate-200 bg-slate-50/60 p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-navy-900">
              <ShieldCheck className="size-4 text-slate-400" aria-hidden />
              {t("legal.contactBeforeTitle")}
            </h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">
              {t("legal.contactBeforeBody")}
            </p>
          </div>

          <div className="mt-10">
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-navy-900">
              <HelpCircle className="size-4 text-slate-400" aria-hidden />
              {t("legal.contactFaqTitle")}
            </h2>
            <div className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {faq.map((item) => (
                <div key={item.q} className="p-5">
                  <h3 className="text-sm font-semibold text-navy-900">{item.q}</h3>
                  <p className="mt-1.5 text-sm leading-7 text-slate-600">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
