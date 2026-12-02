import type { Metadata } from "next";

import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingHeader } from "@/components/marketing/header";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: `${t("legal.termsTitle")} — Reachly` };
}

export default async function TermsPage() {
  const { t, dictionary } = await getI18n();
  const sections = dictionary.legal.termsSections;

  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader />
      <main className="flex-1">
        <div className="container-narrow py-14 sm:py-16">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
            Reachly
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
            {t("legal.termsTitle")}
          </h1>
          <p className="mt-2 text-xs text-slate-400">{t("legal.lastUpdated")}</p>
          <p className="mt-5 text-sm leading-7 text-slate-600">
            {t("legal.termsIntro")}
          </p>

          <div className="prose-legal mt-2">
            {sections.map((section) => (
              <section key={section.title}>
                <h2>{section.title}</h2>
                <p>{section.body}</p>
              </section>
            ))}
            {/* Human-reviewed service + plan notice */}
            <section>
              <h2>Every application is reviewed by a real person.</h2>
              <p>
                At REACHLY, applications are not sent blindly or through automated mass submissions. Each application is manually reviewed by our team before being submitted to real recruiters and companies. We focus on matching your professional profile with relevant job opportunities. Purchasing a plan does not guarantee job offers, interviews or responses from employers. The number of applications included in your plan represents the maximum number of applications we will prepare and submit, subject to your profile, suitability and available opportunities. Plans are one-time packages, not recurring subscriptions; payment is not active until legal and payment requirements are satisfied.
              </p>
            </section>
          </div>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
