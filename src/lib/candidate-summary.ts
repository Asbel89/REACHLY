import type { Application, Consent, ProfessionalProfile, Profile, Resume } from "@/types/db";

export interface CandidateSummaryExtras {
  jobCategories?: string[];
  planName?: string | null;
  planStatus?: string | null;
  maxJobCategories?: number | null;
  totalAllowed?: number | null;
  totalSubmitted?: number | null;
  totalRemaining?: number | null;
}

function clean(v: string | null | undefined): string {
  const s = (v ?? "").trim();
  return s.length ? s : "Não informado";
}

function list(v: string | null | undefined): string {
  const s = (v ?? "").trim();
  return s.length ? s : "Não informado";
}

/**
 * Complete, human-readable candidate summary for admins to copy/paste into an
 * AI to draft a CV. REAL data only; no fabrication; no secrets (no tokens,
 * no service keys, no storage_path); CV referenced by file name + `/api/resumes`.
 */
export function buildCandidateCvSummary(
  profile: Profile,
  professional: ProfessionalProfile | null,
  resumes: Resume[],
  consents: Consent[],
  applications: Application[],
  extras: CandidateSummaryExtras = {},
): string {
  const activeConsent = consents.find((c) => !c.withdrawn_at) ?? null;
  const currentResume = resumes.find((r) => r.is_current) ?? resumes[0] ?? null;
  const employment = (professional?.employment_types ?? []).join(", ");
  const categories = (extras.jobCategories ?? []).join(", ");

  const lines: string[] = [];
  lines.push("=== RESUMO COMPLETO DO CANDIDATO (REACHLY) — cole em uma IA para gerar um currículo ===");
  lines.push("");
  lines.push("## Identificação");
  lines.push(`Nome completo: ${clean(profile.full_name)}`);
  lines.push(`E-mail: ${clean(profile.email)}`);
  lines.push(`Telefone: ${clean(profile.phone)}`);
  lines.push(`WhatsApp: ${clean(profile.whatsapp)}`);
  lines.push(`Localização: ${clean(profile.location)}`);
  lines.push(`Eircode: ${clean(profile.eircode)}`);
  lines.push(`Idioma/locale: ${clean(profile.locale)}`);
  lines.push(`Status do perfil: ${clean(profile.profile_status)}`);
  lines.push(`Membro desde: ${clean(profile.created_at)}`);
  lines.push("");
  lines.push("## Elegibilidade e preferências");
  lines.push(`Elegibilidade de trabalho (work_authorization): ${clean(profile.work_authorization)}`);
  lines.push(`Proficiência em inglês: ${clean(profile.english_level)}`);
  lines.push(`Disponibilidade: ${clean(profile.availability)}`);
  lines.push(`Tipos de trabalho / escala preferida (employment_types): ${list(employment)}`);
  lines.push(`Categorias de emprego desejadas (preferred_positions): ${list(professional?.preferred_positions ?? null)}`);
  lines.push(`Setores/indústrias preferidos (preferred_industries): ${list(professional?.preferred_industries ?? null)}`);
  lines.push(`Categorias selecionadas no plano (candidate_job_categories): ${list(categories)}`);
  lines.push("");
  lines.push("## Experiência profissional");
  lines.push(`Resumo da experiência: ${clean(professional?.experience ?? null)}`);
  lines.push(`Cargos anteriores: ${clean(professional?.previous_positions ?? null)}`);
  lines.push(`Anos de experiência: ${professional?.years_of_experience != null ? String(professional.years_of_experience) : "Não informado"}`);
  lines.push("");
  lines.push("## Formação");
  lines.push(`Educação / formação: ${clean(professional?.education ?? null)}`);
  lines.push("");
  lines.push("## Competências (Skills)");
  lines.push(`Habilidades: ${clean(professional?.skills ?? null)}`);
  lines.push("");
  lines.push("## Currículo (CV)");
  if (resumes.length === 0) {
    lines.push("Nenhum CV enviado.");
  } else {
    lines.push(`CV atual: ${clean(currentResume?.file_name ?? null)} (PDF, ${currentResume?.file_size ?? 0} bytes${currentResume?.is_current ? ", atual" : ""})`);
    lines.push(`Abrir CV: ${currentResume ? `/api/resumes/${currentResume.id}` : "—"}`);
    lines.push(`Total de CVs: ${resumes.length}`);
    for (const r of resumes) {
      lines.push(`- ${clean(r.file_name)} | ${r.mime_type} | ${r.file_size} bytes | ${r.is_current ? "atual" : "anterior"} | /api/resumes/${r.id}`);
    }
  }
  lines.push("");
  lines.push("## Consentimento");
  lines.push(`Consentimento ativo (data_processing_and_cv_sharing): ${activeConsent ? "sim" : "não"}`);
  lines.push(`Policy version: ${clean(activeConsent?.policy_version ?? null)}`);
  lines.push(`Concedido em: ${clean(activeConsent?.granted_at ?? null)}`);
  lines.push(`Retirado em: ${clean(activeConsent?.withdrawn_at ?? null)}`);
  lines.push("");
  lines.push("## Plano & quota (REACHLY)");
  lines.push(`Plano: ${extras.planName ?? "Não selecionado"}`);
  lines.push(`Status do plano: ${extras.planStatus ?? "—"}`);
  lines.push(`Categorias máx.: ${extras.maxJobCategories ?? "—"}`);
  lines.push(`Applications permitidas: ${extras.totalAllowed ?? "—"}`);
  lines.push(`Applications submetidas: ${extras.totalSubmitted ?? "—"}`);
  lines.push(`Applications restantes: ${extras.totalRemaining ?? "—"}`);
  lines.push("");
  lines.push("## Candidaturas (apenas informativo)");
  if (applications.length === 0) {
    lines.push("Nenhuma candidatura.");
  } else {
    for (const a of applications.slice(0, 50)) {
      lines.push(`- ${clean(a.company_name)} | ${clean(a.job_position)} | status=${a.status} | ${clean(a.submitted_at ?? a.created_at)}`);
    }
  }
  lines.push("");
  lines.push("=== FIM DO RESUMO ===");
  return lines.join("\n");
}
