"use client";

import {
  Activity,
  Archive,
  Banknote,
  Bell,
  Briefcase,
  Building2,
  CreditCard,
  Database,
  FileText,
  LayoutDashboard,
  Mail,
  Package,
  Receipt,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Tickets,
  Users,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}

export interface AdminNavGroup {
  label: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    label: "VISÃO GERAL",
    items: [
      { href: "/admin", label: "Painel Geral", icon: LayoutDashboard, exact: true },
      { href: "/admin/analytics", label: "Analytics", icon: Activity },
    ],
  },
  {
    label: "GESTÃO",
    items: [
      { href: "/admin/profile", label: "Admin profile", icon: UserRound },
      { href: "/admin/candidates", label: "Candidatos", icon: Users },
      { href: "/admin/recruiters", label: "Recrutadores", icon: Briefcase },
      { href: "/admin/companies", label: "Empresas", icon: Building2 },
      { href: "/admin/jobs", label: "Vagas", icon: Briefcase },
      { href: "/admin/applications", label: "Candidaturas", icon: Briefcase },
      { href: "/admin/application-file", label: "Arquivo de Candidaturas", icon: FileText },
      { href: "/admin/administrators", label: "Administradores", icon: ShieldCheck },
    ],
  },
  {
    label: "COMERCIAL",
    items: [
      { href: "/admin/finance", label: "Financeiro", icon: Banknote },
      { href: "/admin/transactions", label: "Transações", icon: Receipt },
      { href: "/admin/payments", label: "Pagamentos", icon: CreditCard },
      { href: "/admin/refunds", label: "Reembolsos", icon: RefreshCw },
      { href: "/admin/subscriptions", label: "Assinaturas", icon: CreditCard },
      { href: "/admin/plans", label: "Planos", icon: Package },
      { href: "/admin/coupons", label: "Cupons e Promoções", icon: Sparkles },
      { href: "/admin/invoices", label: "Faturas", icon: FileText },
    ],
  },
  {
    label: "RELACIONAMENTO",
    items: [
      { href: "/admin/marketing", label: "Marketing", icon: Sparkles },
      { href: "/admin/campaigns", label: "Campanhas", icon: Mail },
      { href: "/admin/notifications", label: "Notificações", icon: Bell },
      { href: "/admin/emails", label: "E-mails", icon: Mail },
      { href: "/admin/support", label: "Suporte", icon: ShieldCheck },
      { href: "/admin/tickets", label: "Tickets", icon: Tickets },
      { href: "/admin/feedbacks", label: "Feedbacks", icon: Sparkles },
    ],
  },
  {
    label: "RELATÓRIOS",
    items: [
      { href: "/admin/reports", label: "Relatórios Gerais", icon: ScrollText },
      { href: "/admin/reports/financial", label: "Relatórios Financeiros", icon: Banknote },
      { href: "/admin/reports/users", label: "Relatórios de Usuários", icon: Users },
      { href: "/admin/reports/applications", label: "Relatórios de Candidaturas", icon: Briefcase },
    ],
  },
  {
    label: "SISTEMA",
    items: [
      { href: "/admin/logs", label: "Logs", icon: ScrollText },
      { href: "/admin/audit", label: "Auditoria", icon: ShieldCheck },
      { href: "/admin/security", label: "Segurança", icon: ShieldCheck },
      { href: "/admin/sessions", label: "Sessões Ativas", icon: Activity },
      { href: "/admin/integrations", label: "Integrações", icon: Database },
      { href: "/admin/api", label: "API", icon: Database },
      { href: "/admin/backups", label: "Backups", icon: Archive },
      { href: "/admin/settings", label: "Configurações", icon: ShieldCheck },
      // Legacy atualizações; não duplica notificações.
      { href: "/admin/updates", label: "Atualizações", icon: Bell },
    ],
  },
];

function isActive(pathname: string, item: AdminNavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-2" aria-label="Admin">
      {ADMIN_NAV_GROUPS.map((group) => (
        <details key={group.label} className="rounded-lg border border-slate-200 bg-white" open>
          <summary className="cursor-pointer select-none px-3 py-2 text-[11px] font-semibold tracking-wide text-slate-500">
            {group.label}
          </summary>
          <div className="space-y-1 px-1 pb-2">
            {group.items.map((item) => {
              const active = isActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium ${
                    active ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-50 hover:text-navy-900"
                  }`}
                >
                  <item.icon className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </details>
      ))}
    </nav>
  );
}
