import type { Metadata } from "next";

import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingHeader } from "@/components/marketing/header";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: `${t("legal.privacyTitle")} — Reachly` };
}

export default async function PrivacyPage() {
  const { t, dictionary } = await getI18n();
  const sections = dictionary.legal.privacySections;

  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader />
      <main className="flex-1">
        <div className="container-narrow py-14 sm:py-16">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
            Reachly
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
            {t("legal.privacyTitle")}
          </h1>
          <p className="mt-2 text-xs text-slate-400">{t("legal.lastUpdated")}</p>
          <p className="mt-5 text-sm leading-7 text-slate-600">
            {t("legal.privacyIntro")}
          </p>

          <div className="prose-legal mt-2">
            {sections.map((section) => (
              <section key={section.title}>
                <h2>{section.title}</h2>
                <p>{section.body}</p>
              </section>
            ))}
          </div>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
