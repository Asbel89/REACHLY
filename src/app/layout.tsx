import type { Metadata } from "next";

import { I18nProvider } from "@/components/providers/i18n-provider";
import { getI18n } from "@/lib/i18n/server";
import { getSiteUrl } from "@/lib/supabase/config";

import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { dictionary: dict, locale } = await getI18n();
  const siteUrl = getSiteUrl();

  return {
    metadataBase: new URL(siteUrl),
    title: dict.meta.title,
    description: dict.meta.description,
    applicationName: "Reachly",
    icons: { icon: "/icon-logo.jpg", apple: "/icon-logo.jpg", shortcut: "/icon-logo.jpg" },
    keywords: [
      "CV Ireland",
      "curriculo Irlanda",
      "Dublin jobs",
      "Brazilian professionals Ireland",
      "work in Ireland",
    ],
    openGraph: {
      title: dict.meta.title,
      description: dict.meta.description,
      type: "website",
      locale: locale === "pt" ? "pt_BR" : "en_IE",
      siteName: "Reachly",
      url: "/",
    },
    twitter: {
      card: "summary_large_image",
      title: dict.meta.title,
      description: dict.meta.description,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { locale, dictionary } = await getI18n();

  return (
    <html lang={locale === "pt" ? "pt-BR" : "en-IE"}>
      <body className="min-h-screen bg-white font-sans">
        <I18nProvider locale={locale} dictionary={dictionary}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
