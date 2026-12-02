"use client";

import {
  ArrowLeft,
  Bell,
  BellRing,
  Briefcase,
  Building2,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { logoutAction } from "@/actions/auth";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useI18n } from "@/components/providers/i18n-provider";
import { Avatar } from "@/components/ui/avatar";
import { Logo } from "@/components/ui/logo";
import { AdminNav } from "@/components/shell/admin-nav";
import { cn } from "@/lib/utils";

type ShellVariant = "candidate" | "admin";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  badge?: number;
}

export function AppShell({
  variant,
  user,
  unreadCount = 0,
  children,
}: {
  variant: ShellVariant;
  user: { name: string; email: string };
  unreadCount?: number;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const nav: NavItem[] =
    variant === "admin"
      ? [
          {
            href: "/admin",
            label: t("admin.nav.dashboard"),
            icon: LayoutDashboard,
            exact: true,
          },
          { href: "/admin/profile", label: "Admin profile", icon: UserRound },
          { href: "/admin/candidates", label: t("admin.nav.candidates"), icon: Users },
          {
            href: "/admin/applications",
            label: t("admin.nav.applications"),
            icon: Briefcase,
          },
          { href: "/admin/application-file", label: "Arquivo candidaturas", icon: FileText },
          { href: "/admin/recruiters", label: t("admin.nav.recruiters"), icon: Building2 },
          { href: "/admin/plans", label: t("admin.nav.plans"), icon: Package },
          { href: "/admin/updates", label: t("admin.nav.updates"), icon: BellRing },
          { href: "/admin/settings", label: t("admin.nav.settings"), icon: Settings },
        ]
      : [
          {
            href: "/dashboard",
            label: t("dashboard.nav.overview"),
            icon: LayoutDashboard,
            exact: true,
          },
          { href: "/dashboard/profile", label: t("dashboard.nav.profile"), icon: UserRound },
          { href: "/dashboard/cv", label: t("dashboard.nav.cv"), icon: FileText },
          {
            href: "/dashboard/applications",
            label: t("dashboard.nav.applications"),
            icon: Briefcase,
          },
          {
            href: "/dashboard/notifications",
            label: t("dashboard.nav.notifications"),
            icon: Bell,
            badge: unreadCount,
          },
          { href: "/dashboard/settings", label: t("dashboard.nav.settings"), icon: Settings },
        ];

  function isActive(item: NavItem) {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  const roleLabel = variant === "admin" ? t("admin.role") : t("auth.loginEyebrow");
  const backHref = variant === "admin" ? "/admin" : "/dashboard";

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between gap-2 border-b border-slate-100 px-5">
        <Logo href={variant === "admin" ? "/admin" : "/dashboard"} />
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="inline-flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"
          aria-label={t("common.close")}
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <div className="px-5 pt-5">
        <span className="inline-flex items-center rounded-full bg-navy-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-navy-700 ring-1 ring-inset ring-navy-200">
          {roleLabel}
        </span>
      </div>

      <nav className="mt-3 flex-1 space-y-0.5 overflow-y-auto px-3 pb-4" aria-label={roleLabel}>
        {variant === "admin" ? <AdminNav /> : null}
        {variant === "admin" ? null : nav.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-navy-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-navy-900",
              )}
            >
              <item.icon
                className={cn(
                  "size-4 shrink-0",
                  active ? "text-white" : "text-slate-400 group-hover:text-navy-700",
                )}
                aria-hidden
              />
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.badge ? (
                <span
                  className={cn(
                    "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                    active ? "bg-white/15 text-white" : "bg-brand-600 text-white",
                  )}
                >
                  {item.badge > 99 ? "99+" : item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-100 p-3">
        <div className="mb-2 px-1">
          <LanguageSwitcher className="w-full justify-center" />
        </div>
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <Avatar name={user.name || user.email || "?"} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-navy-900">
              {user.name || user.email}
            </p>
            <p className="truncate text-xs text-slate-400">{user.email}</p>
          </div>
        </div>
        <div className="mt-1 space-y-0.5">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-navy-900"
          >
            <ArrowLeft className="size-4 text-slate-400" aria-hidden />
            {variant === "admin" ? t("admin.nav.backToSite") : t("dashboard.nav.backToSite")}
          </Link>
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-navy-900"
            >
              <LogOut className="size-4 text-slate-400" aria-hidden />
              {variant === "admin" ? t("admin.nav.logout") : t("dashboard.nav.logout")}
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:block">
        {sidebar}
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 lg:hidden">
        <Logo href={backHref} />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600"
          aria-expanded={open}
          aria-label={t("dashboard.mobileMenu")}
        >
          <Menu className="size-4" aria-hidden />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-navy-950/40 backdrop-blur-sm"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-pop">
            {sidebar}
          </aside>
        </div>
      )}

      <main className="lg:pl-64">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
