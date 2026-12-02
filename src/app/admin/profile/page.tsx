import { BellRing, CalendarClock, FileText, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";

import { adminUpdateUserProfileFormAction } from "@/actions/admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { getMyProfile, requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/i18n";
import { formatOsNumber } from "@/lib/os";
import { createClient } from "@/lib/supabase/server";
import type { Application, Profile, Resume } from "@/types/db";

type PersonRow = Profile;
type Tab = "dashboard" | "users" | "recent" | "plans" | "applications" | "cvs" | "consent" | "audit";

const TABS: { key: Tab; label: string }[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "users", label: "Todos os usuários" },
  { key: "recent", label: "Recentes / Fila" },
  { key: "plans", label: "Planos" },
  { key: "applications", label: "Candidaturas" },
  { key: "cvs", label: "Currículos" },
  { key: "consent", label: "Consentimento" },
  { key: "audit", label: "Auditoria" },
];

function isTab(value: string | undefined): value is Tab {
  return TABS.some((t) => t.key === value);
}

function PersonCard({ p, adminIds }: { p: PersonRow; adminIds: Set<string> }) {
  return (
    <form id={`person-form-${p.id}`} action={adminUpdateUserProfileFormAction} className="rounded-xl border border-slate-200 p-4">
      <input type="hidden" name="candidateId" value={p.id} />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-navy-900">{p.full_name || p.email}</p>
          <p className="text-xs text-slate-500">{p.email}</p>
          <p className="mt-1 font-mono text-[11px] text-slate-500">user_UUID: {p.id}</p>
          <p className="mt-1 text-[11px] text-slate-400">
            Cadastro: {formatDateTime(p.created_at, "pt")} · Atualizado: {formatDateTime(p.updated_at, "pt")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {adminIds.has(p.id) ? <Badge variant="green">admin</Badge> : <Badge variant="outline">user</Badge>}
          <Badge variant={p.profile_status === "submitted" ? "green" : "amber"}>{p.profile_status}</Badge>
          <Badge variant="outline">{formatOsNumber(p.os_number)}</Badge>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Input name="full_name" defaultValue={p.full_name ?? ""} placeholder="Nome completo" required />
        <Input name="email" type="email" defaultValue={p.email ?? ""} placeholder="E-mail" />
        <Input name="phone" defaultValue={p.phone ?? ""} placeholder="Telefone" />
        <Input name="whatsapp" defaultValue={p.whatsapp ?? ""} placeholder="WhatsApp" />
        <Input name="location" defaultValue={p.location ?? ""} placeholder="Localização" />
        <Input name="eircode" defaultValue={p.eircode ?? ""} placeholder="Eircode" />
        <Input name="os_number" value={p.os_number ?? ""} readOnly className="bg-slate-50" />

        <Select name="profile_status" defaultValue={p.profile_status ?? "draft"}>
          <option value="draft">draft / inativo</option>
          <option value="submitted">submitted / ativo</option>
        </Select>

        <Select name="english_level" defaultValue={p.english_level ?? ""}>
          <option value="">Inglês —</option>
          <option value="beginner">beginner</option>
          <option value="elementary">elementary</option>
          <option value="intermediate">intermediate</option>
          <option value="advanced">advanced</option>
          <option value="fluent">fluent</option>
        </Select>

        <Select name="work_authorization" defaultValue={p.work_authorization ?? ""}>
          <option value="">Work auth —</option>
          <option value="eu_citizen">eu_citizen</option>
          <option value="stamp_1">stamp_1</option>
          <option value="stamp_1g">stamp_1g</option>
          <option value="stamp_2">stamp_2</option>
          <option value="stamp_4">stamp_4</option>
          <option value="other">other</option>
        </Select>

        <Select name="availability" defaultValue={p.availability ?? ""}>
          <option value="">Disponibilidade —</option>
          <option value="immediately">immediately</option>
          <option value="within_1_week">within_1_week</option>
          <option value="within_2_weeks">within_2_weeks</option>
          <option value="other">other</option>
        </Select>

        <Select name="locale" defaultValue={p.locale ?? "pt"}>
          <option value="pt">pt</option>
          <option value="en">en</option>
        </Select>
      </div>

      <div className="mt-3">
        <Textarea name="reason" placeholder="Motivo da alteração (auditoria)" className="min-h-16" />
      </div>

      <div className="mt-3">
        <Button type="submit" variant="secondary">Salvar alterações</Button>
      </div>
    </form>
  );
}

export default async function AdminProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const adminUser = await requireAdmin();
  const adminProfile = await getMyProfile();
  const supabase = await createClient();
  const params = await searchParams;
  const tab: Tab = isTab(params.tab) ? params.tab : "dashboard";

  const [
    { data: peopleData },
    { data: rolesData },
    { data: appsData },
    { data: resumesData },
    { data: consentsData },
    { data: subsData },
    { data: auditData },
  ] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at", { ascending: false }),
    supabase.from("user_roles").select("user_id, role"),
    supabase.from("applications").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("resumes").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("consents").select("user_id, consent_type, withdrawn_at").limit(1000),
    supabase.from("candidate_subscriptions").select("candidate_id, plan_id, status, payment_status").order("selected_at", { ascending: false }).limit(500),
    supabase.from("administrative_audit_logs").select("*").order("timestamp", { ascending: false }).limit(100),
  ]);

  const people = (peopleData ?? []) as PersonRow[];
  const adminIds = new Set((rolesData ?? []).filter((r) => (r as { role: string }).role === "admin").map((r) => (r as { user_id: string }).user_id));
  const applications = (appsData ?? []) as Application[];
  const resumes = (resumesData ?? []) as Resume[];
  const consents = (consentsData ?? []) as { user_id: string; consent_type: string; withdrawn_at: string | null }[];
  const subs = (subsData ?? []) as { candidate_id: string; plan_id: string; status: string; payment_status: string }[];
  const audit = (auditData ?? []) as { id: string; action: string; entity_type: string; entity_id: string | null; timestamp: string }[];

  const submittedPeople = people.filter((p) => p.profile_status === "submitted").length;
  const activeConsent = new Set(consents.filter((c) => !c.withdrawn_at).map((c) => c.user_id)).size;
  const submittedApps = applications.filter((a) => ["submitted", "viewed_confirmed", "response_received", "interview_scheduled", "rejected"].includes(a.status)).length;
  const pendingApps = applications.filter((a) => a.status === "pending_review" || a.status === "approved").length;

  // Recent / queue in registration order: oldest first, for service work.
  const recentQueue = [...people].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  const nameOf = (id: string | null) => people.find((p) => p.id === id)?.full_name || people.find((p) => p.id === id)?.email || "—";

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Perfil admin"
        description={`Conta: ${adminUser.email ?? adminProfile?.email ?? ""}. Total administrativo.`}
      />

      {/* Admin identity */}
      <Card className="mt-6">
        <CardContent className="flex flex-wrap items-center gap-3 p-5 text-sm">
          <ShieldCheck className="size-4 text-emerald-600" aria-hidden />
          <span className="font-medium text-navy-900">{adminProfile?.full_name ?? "Admin"}</span>
          <span className="text-slate-500">{adminUser.email ?? adminProfile?.email}</span>
          <Badge variant="green">admin</Badge>
          <Badge variant="outline">{formatOsNumber(adminProfile?.os_number)}</Badge>
          <Link href="/admin/plans" className="text-xs font-medium text-brand-600 hover:underline">Planos</Link>
          <Link href="/admin/updates" className="text-xs font-medium text-brand-600 hover:underline">Enviar update</Link>
        </CardContent>
      </Card>

      {/* Tabs */}
      <nav className="mt-6 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/profile?tab=${t.key}`}
            className={`rounded-lg px-3 py-2 text-xs font-medium ${tab === t.key ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-50"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "dashboard" && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Users} label="Total de pessoas" value={String(people.length)} tone="navy" />
            <StatCard icon={ShieldCheck} label="Perfis ativos" value={String(submittedPeople)} tone="green" />
            <StatCard icon={ShieldCheck} label="Consentimento ativo" value={String(activeConsent)} tone="green" />
            <StatCard icon={CalendarClock} label="Admins" value={String(adminIds.size)} tone="violet" />
            <StatCard icon={FileText} label="Candidaturas" value={String(applications.length)} tone="blue" />
            <StatCard icon={FileText} label="Candidaturas enviadas" value={String(submittedApps)} tone="green" />
            <StatCard icon={BellRing} label="Aguardando revisão" value={String(pendingApps)} tone="amber" />
            <StatCard icon={FileText} label="Currículos" value={String(resumes.length)} tone="navy" />
          </div>

          <Card className="mt-6">
            <CardHeader title="Mais recentes cadastrados" description="Use a aba Recentes / Fila para trabalhar por ordem de cadastro." />
            <CardContent className="space-y-2">
              {recentQueue.slice(-5).reverse().map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3 text-sm">
                  <span className="font-medium text-navy-900">{p.full_name || p.email}</span>
                  <span className="text-xs text-slate-500">{formatDateTime(p.created_at, "pt")}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}

      {tab === "users" && (
        <Card className="mt-6">
          <CardHeader title="Todos os usuários" description="Veja e altere os dados diretamente pelo site." />
          <CardContent className="space-y-4">
            {people.map((p) => <PersonCard key={p.id} p={p} adminIds={adminIds} />)}
          </CardContent>
        </Card>
      )}

      {tab === "recent" && (
        <Card className="mt-6">
          <CardHeader title="Recentes / Fila por ordem de cadastro" description="Mais antigo primeiro para você fazer o serviço em ordem." />
          <CardContent className="space-y-4">
            {recentQueue.map((p, index) => (
              <div key={p.id} className="rounded-xl border border-slate-200 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-navy-900">#{index + 1} · {p.full_name || p.email}</p>
                    <p className="text-xs text-slate-500">
                      Cadastro: {formatDateTime(p.created_at, "pt")} · {formatOsNumber(p.os_number)} · {p.profile_status}
                    </p>
                  </div>
                </div>
                <PersonCard p={p} adminIds={adminIds} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "plans" && (
        <Card className="mt-6">
          <CardHeader title="Planos" />
          <CardContent className="space-y-2">
            {subs.length === 0 ? <p className="text-sm text-slate-500">Nenhum plano selecionado.</p> : subs.map((s, i) => (
              <div key={`${s.candidate_id}-${i}`} className="flex flex-wrap items-center justify-between rounded-lg border border-slate-100 p-3 text-sm">
                <span className="font-medium text-navy-900">{nameOf(s.candidate_id)}</span>
                <span className="text-slate-500">{s.plan_id} · {s.status} · {s.payment_status}</span>
              </div>
            ))}
            <Link href="/admin/plans" className="mt-3 inline-block text-sm font-medium text-brand-600 hover:underline">Abrir /admin/plans</Link>
          </CardContent>
        </Card>
      )}

      {tab === "applications" && (
        <Card className="mt-6">
          <CardHeader title="Candidaturas" />
          <CardContent className="space-y-2">
            {applications.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between rounded-lg border border-slate-100 p-3 text-sm">
                <span className="font-medium text-navy-900">{a.company_name} · {a.job_position}</span>
                <span className="text-slate-500">{nameOf(a.user_id)} · {a.status} · {formatDateTime(a.created_at, "pt")}</span>
              </div>
            ))}
            <Link href="/admin/applications" className="mt-3 inline-block text-sm font-medium text-brand-600 hover:underline">Abrir /admin/applications</Link>
          </CardContent>
        </Card>
      )}

      {tab === "cvs" && (
        <Card className="mt-6">
          <CardHeader title="Currículos" />
          <CardContent className="space-y-2">
            {resumes.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between rounded-lg border border-slate-100 p-3 text-sm">
                <span className="font-medium text-navy-900">{r.file_name}</span>
                <span className="text-slate-500">{nameOf(r.user_id)} · {r.is_current ? "atual" : "anterior"} · {formatDateTime(r.created_at, "pt")}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "consent" && (
        <Card className="mt-6">
          <CardHeader title="Consentimento" />
          <CardContent className="space-y-2">
            {consents.map((c, i) => (
              <div key={`${c.user_id}-${c.consent_type}-${i}`} className="flex flex-wrap items-center justify-between rounded-lg border border-slate-100 p-3 text-sm">
                <span className="font-medium text-navy-900">{nameOf(c.user_id)}</span>
                <span className="text-slate-500">{c.consent_type} · {c.withdrawn_at ? "retirado" : "ativo"}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "audit" && (
        <Card className="mt-6">
          <CardHeader title="Auditoria" description="administrative_audit_logs" />
          <CardContent className="space-y-2">
            {audit.map((a) => (
              <div key={a.id} className="rounded-lg border border-slate-100 p-3 text-sm">
                <span className="font-medium text-navy-900">{a.action}</span>{" "}
                <span className="text-slate-500">{a.entity_type} · {a.entity_id ?? ""} · {formatDateTime(a.timestamp, "pt")}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader title="Admin total" />
        <CardContent className="text-sm leading-relaxed text-slate-600">
          `/admin/profile` · `/admin/plans` · `/admin/updates` · `/admin/applications` · `/admin/candidates/[id]`. Role `admin` no `user_roles`.
        </CardContent>
      </Card>
    </div>
  );
}
