import Link from "next/link";

import { Logo } from "@/components/ui/logo";
import { getI18n } from "@/lib/i18n/server";

export async function MarketingFooter() {
  const { t } = await getI18n();
  const year = new Date().getFullYear();

  const productLinks = [
    { href: "/#how-it-works", label: t("nav.howItWorks") },
    { href: "/#benefits", label: t("nav.benefits") },
    { href: "/register", label: t("nav.createAccount") },
  ];

  const supportLinks = [
    { href: "/contact", label: t("footer.contact") },
    { href: "/login", label: t("nav.login") },
  ];

  const legalLinks = [
    { href: "/privacy", label: t("footer.privacy") },
    { href: "/terms", label: t("footer.terms") },
  ];

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="container-page py-12">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="max-w-xs">
            <Logo />
            <p className="mt-4 text-sm leading-relaxed text-slate-500">{t("footer.tagline")}</p>
            <p className="mt-3 text-xs text-slate-400">{t("footer.madeIn")}</p>
          </div>

          <FooterColumn title={t("footer.product")} links={productLinks} />
          <FooterColumn title={t("footer.legal")} links={legalLinks} />
          <FooterColumn title={t("footer.support")} links={supportLinks} />
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-slate-100 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} Reachly. {t("footer.rights")}
          </p>
          <p className="max-w-xl leading-relaxed sm:text-right">{t("landing.disclaimer")}</p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { href: string; label: string }[];
}) {
  return (
    <div>
      <h2 className="text-xs font-semibold uppercase tracking-wider text-navy-900">{title}</h2>
      <ul className="mt-3 space-y-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="text-sm text-slate-500 transition-colors hover:text-navy-900"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
