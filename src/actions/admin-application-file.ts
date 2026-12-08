"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser, isAdmin, isSessionMfaVerified, requireAdminMfa } from "@/lib/auth";
import { normalizeOsNumber } from "@/lib/os";
import { validatePdfFile } from "@/lib/pdf";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "application-files";
const MAX_BYTES = 5 * 1024 * 1024;

export interface AdminApplicationFileResult {
  error?: string;
  success?: boolean;
}

async function adminCtx() {
  const user = await getCurrentUser();
  if (!user) return { error: "Unauthorized" } as const;
  const supabase = await createClient();
  if (!(await isAdmin(supabase, user.id))) return { error: "Forbidden" } as const;
  // Optional admin MFA: require AAL2 for administrative actions.
  if (requireAdminMfa() && !(await isSessionMfaVerified())) return { error: "Forbidden" } as const;
  return { user, supabase } as const;
}

function safeFileName(name: string): string {
  const base = name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120);
  return base || "candidaturas.pdf";
}

/** Admin uploads ONE PDF per user; user sees it in Candidaturas. */
export async function adminUploadApplicationFileAction(formData: FormData): Promise<AdminApplicationFileResult> {
  const ctx = await adminCtx();
  if ("error" in ctx) return { error: ctx.error };
  const { user, supabase } = ctx;

  const candidateIdRaw = String(formData.get("candidateId") ?? formData.get("user_UUID") ?? "").trim();
  const osNumberRaw = String(formData.get("osNumber") ?? formData.get("os_number") ?? "").trim();
  const file = formData.get("file");
  const markApplicationsCompleted =
    formData.get("applicationsCompleted") === "true" ||
    formData.get("applicationsCompleted") === "on" ||
    formData.get("applications_completed") === "true" ||
    formData.get("applications_completed") === "on";

  const hasFile = file instanceof File;

  const applicationsSentProvided =
    (formData.get("applicationsSent") ?? formData.get("totalSubmitted")) != null &&
    String(formData.get("applicationsSent") ?? formData.get("totalSubmitted")).trim() !== "";

  // If admin only marks progress/fills numbers, no PDF is required.
  if (!hasFile && !markApplicationsCompleted && !applicationsSentProvided) {
    return { error: "Selecione um arquivo PDF, marque applicationsCompleted ou preencha applicationsSent." };
  }
  if (file instanceof File) {
    // Security: require PDF extension AND declared MIME AND %PDF- magic bytes,
    // not just one signal. Reject empty / oversized / malformed PDFs.
    const pdfCheck = await validatePdfFile(file, { maxBytes: MAX_BYTES });
    if (!pdfCheck.ok) {
      const messages: Record<string, string> = {
        not_pdf_extension: "Apenas PDF.",
        not_pdf_mime: "Apenas PDF.",
        not_pdf_magic: "Arquivo PDF inválido (assinatura não reconhecida).",
        empty: "Arquivo vazio.",
        too_large: "PDF até 5 MB.",
        not_a_file: "Arquivo inválido.",
      };
      return { error: messages[pdfCheck.reason] ?? "Apenas PDF." };
    }
  }

  let candidateId = candidateIdRaw;

  // Prefer OS; fallback UUID.
  if (!candidateId && osNumberRaw) {
    const osNumber = normalizeOsNumber(osNumberRaw).replace(/^OS\s*#/i, "").replace(/^OS-/i, "").replace(/\D/g, "");
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("os_number", osNumber)
      .maybeSingle();
    candidateId = (profile as { id: string } | null)?.id ?? "";
  }

  if (!candidateId) return { error: "Informe OS ou user_UUID." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", candidateId)
    .maybeSingle();
  if (!profile) return { error: "Usuário não encontrado." };

  const pdfFile = file instanceof File ? file : null;

  // Admin can mark progress + fill applicationsSent without uploading any PDF.
  if (!pdfFile) {
    const applicationsSentRaw = formData.get("applicationsSent") ?? formData.get("totalSubmitted");
    const applicationsSentNumber = Number(applicationsSentRaw);
    const hasApplicationsSent =
      applicationsSentRaw != null &&
      String(applicationsSentRaw).trim() !== "" &&
      Number.isFinite(applicationsSentNumber);

    if (hasApplicationsSent) {
      const applicationsSent = Math.max(0, Math.floor(applicationsSentNumber));
      const { data: quota } = await supabase
        .from("application_quotas")
        .select("total_allowed, plan_id")
        .eq("candidate_id", candidateId)
        .maybeSingle();
      const totalAllowed = (quota as { total_allowed: number } | null)?.total_allowed ?? 0;
      const totalSubmitted = Math.min(applicationsSent, totalAllowed || applicationsSent);
      await supabase
        .from("application_quotas")
        .upsert(
          {
            candidate_id: candidateId,
            plan_id: (quota as { plan_id: string } | null)?.plan_id ?? "starter",
            total_allowed: totalAllowed,
            total_submitted: totalSubmitted,
            total_remaining: Math.max(totalAllowed - totalSubmitted, 0),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "candidate_id" },
        );
    }

    if (markApplicationsCompleted) {
      await supabase
        .from("candidate_subscriptions")
        .update({ applications_completed: true, updated_at: new Date().toISOString() })
        .eq("candidate_id", candidateId)
        .in("status", ["awaiting_activation", "active", "suspended"]);
    }

    try {
      await supabase.rpc("admin_record_audit", {
        p_action: "set_applications_completed",
        p_entity_type: "candidate_subscriptions",
        p_entity_id: candidateId,
        p_previous_values: null,
        p_new_values: { applications_completed: markApplicationsCompleted, applications_sent: hasApplicationsSent },
        p_reason: "admin marked/filled without PDF upload",
      });
    } catch {}

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/profile");
    revalidatePath("/dashboard/plan");
    revalidatePath("/dashboard", "layout");
    revalidatePath("/admin/application-file");
    revalidatePath("/admin/plans");
    revalidatePath("/admin/profile");
    return { success: true };
  }

  const { data: existing } = await supabase
    .from("candidate_application_files")
    .select("id, storage_path")
    .eq("user_id", candidateId)
    .maybeSingle();

  // Randomized, unguessable object name; original name kept only for display.
  const storagePath = `${candidateId}/${crypto.randomUUID()}.pdf`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, pdfFile, { contentType: "application/pdf", upsert: false });
  if (uploadError) return { error: `Falha no upload: ${uploadError.message}` };

  const row = {
    user_id: candidateId,
    file_name: pdfFile.name || "candidaturas.pdf",
    storage_path: storagePath,
    mime_type: "application/pdf",
    file_size: pdfFile.size,
    uploaded_by: user.id,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("candidate_application_files")
    .upsert(row, { onConflict: "user_id" });
  if (error) {
    await supabase.storage.from(BUCKET).remove([storagePath]).catch(() => {});
    return { error: `Falha ao salvar: ${error.message}` };
  }

  // Remove old file after successful replace.
  if (existing && (existing as { storage_path: string }).storage_path) {
    await supabase.storage.from(BUCKET).remove([(existing as { storage_path: string }).storage_path]).catch(() => {});
  }

  // Admin can fill real number of applications sent to companies.
  const applicationsSentRaw = formData.get("applicationsSent") ?? formData.get("totalSubmitted");
  const applicationsSentNumber = Number(applicationsSentRaw);
  const applicationsSent =
    applicationsSentRaw == null || String(applicationsSentRaw).trim() === "" || !Number.isFinite(applicationsSentNumber)
      ? null
      : Math.max(0, Math.floor(applicationsSentNumber));

  if (applicationsSent !== null) {
    const { data: quota } = await supabase
      .from("application_quotas")
      .select("total_allowed, plan_id")
      .eq("candidate_id", candidateId)
      .maybeSingle();
    const totalAllowed = (quota as { total_allowed: number } | null)?.total_allowed ?? 0;
    const totalSubmitted = Math.min(applicationsSent, totalAllowed || applicationsSent);
    await supabase
      .from("application_quotas")
      .upsert(
        {
          candidate_id: candidateId,
          plan_id: (quota as { plan_id: string } | null)?.plan_id ?? "starter",
          total_allowed: totalAllowed,
          total_submitted: totalSubmitted,
          total_remaining: Math.max(totalAllowed - totalSubmitted, 0),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "candidate_id" },
      );
  }

  // Optional admin check: purchased application quantity has been fully sent.
  if (markApplicationsCompleted) {
    await supabase
      .from("candidate_subscriptions")
      .update({ applications_completed: true, updated_at: new Date().toISOString() })
      .eq("candidate_id", candidateId)
      .in("status", ["awaiting_activation", "active", "suspended"]);
  }

  // Notify user that their single PDF is available in Candidaturas.
  await supabase.from("notifications").insert({
    user_id: candidateId,
    title: "Arquivo de candidaturas",
    message: `Seu PDF "${pdfFile.name || "candidaturas.pdf"}" está disponível em Candidaturas.`,
    link: "/dashboard/applications",
  });

  try {
    await supabase.rpc("admin_record_audit", {
      p_action: "upload_application_file",
      p_entity_type: "candidate_application_files",
      p_entity_id: candidateId,
      p_previous_values: existing ?? null,
      p_new_values: row,
      p_reason: "admin uploaded single PDF for Candidaturas",
    });
  } catch {
    // upload already succeeded; audit best-effort
  }

  revalidatePath("/dashboard/applications");
  revalidatePath("/dashboard/profile");
  revalidatePath("/dashboard/plan");
  revalidatePath("/dashboard/notifications");
  revalidatePath("/dashboard", "layout");
  revalidatePath("/admin");
  revalidatePath("/admin/applications");
  revalidatePath("/admin/profile");

  return { success: true };
}

/** Admin-only: remove the single PDF from user's Candidaturas. */
export async function adminRemoveApplicationFileAction(formData: FormData): Promise<AdminApplicationFileResult> {
  const ctx = await adminCtx();
  if ("error" in ctx) return { error: ctx.error };
  const { user, supabase } = ctx;

  const candidateIdRaw = String(formData.get("candidateId") ?? formData.get("user_UUID") ?? "").trim();
  const osNumberRaw = String(formData.get("osNumber") ?? formData.get("os_number") ?? "").trim();

  let candidateId = candidateIdRaw;
  if (!candidateId && osNumberRaw) {
    const osNumber = normalizeOsNumber(osNumberRaw).replace(/^OS\s*#/i, "").replace(/^OS-/i, "").replace(/\D/g, "");
    const { data: profile } = await supabase.from("profiles").select("id").eq("os_number", osNumber).maybeSingle();
    candidateId = (profile as { id: string } | null)?.id ?? "";
  }
  if (!candidateId) return { error: "Informe OS ou user_UUID." };

  const { data: existing } = await supabase
    .from("candidate_application_files")
    .select("id, storage_path")
    .eq("user_id", candidateId)
    .maybeSingle();
  if (!existing) return { success: true };

  const row = existing as { id: string; storage_path: string };
  const { error } = await supabase.from("candidate_application_files").delete().eq("id", row.id);
  if (error) return { error: `Falha ao remover: ${error.message}` };

  await supabase.storage.from(BUCKET).remove([row.storage_path]).catch(() => {});

  try {
    await supabase.rpc("admin_record_audit", {
      p_action: "remove_application_file",
      p_entity_type: "candidate_application_files",
      p_entity_id: candidateId,
      p_previous_values: row,
      p_new_values: null,
      p_reason: `admin ${user.id} removed PDF`,
    });
  } catch {}

  revalidatePath("/dashboard/applications");
  revalidatePath("/dashboard", "layout");
  revalidatePath("/admin");
  revalidatePath(`/admin/candidates/${candidateId}`);
  revalidatePath("/admin/application-file");
  revalidatePath("/admin/profile");
  return { success: true };
}

export async function adminUploadApplicationFileFormAction(formData: FormData): Promise<void> {
  await adminUploadApplicationFileAction(formData);
}

export async function adminRemoveApplicationFileFormAction(formData: FormData): Promise<void> {
  await adminRemoveApplicationFileAction(formData);
}
