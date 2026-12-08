"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser, isAdmin, isSessionMfaVerified, requireAdminMfa } from "@/lib/auth";
import { validatePdfFile } from "@/lib/pdf";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "application-files";
const MAX_BYTES = 5 * 1024 * 1024;

export interface AdminResumeFileResult {
  error?: string;
  success?: boolean;
}

async function adminCtx() {
  const user = await getCurrentUser();
  if (!user) return { error: "Unauthorized" } as const;

  const supabase = await createClient();
  if (!(await isAdmin(supabase, user.id))) return { error: "Forbidden" } as const;
  if (requireAdminMfa() && !(await isSessionMfaVerified())) return { error: "Forbidden" } as const;

  return { user, supabase } as const;
}

function pdfValidationError(reason: string): string {
  const messages: Record<string, string> = {
    not_pdf_extension: "Envie apenas arquivos com extensão PDF.",
    not_pdf_mime: "O arquivo precisa ser um PDF válido.",
    not_pdf_magic: "O conteúdo do arquivo não é um PDF válido.",
    empty: "O arquivo está vazio.",
    too_large: "O PDF pode ter no máximo 5 MB.",
    not_a_file: "Arquivo inválido.",
  };

  return messages[reason] ?? "Não foi possível validar o PDF.";
}

function revalidateResumePaths(candidateId: string) {
  revalidatePath("/dashboard/cv");
  revalidatePath("/dashboard", "layout");
  revalidatePath("/admin/candidates");
  revalidatePath(`/admin/candidates/${candidateId}`);
}

/** Admin-only: attach one or more PDFs to a candidate's Currículos tab. */
export async function adminUploadResumeFileAction(formData: FormData): Promise<AdminResumeFileResult> {
  const ctx = await adminCtx();
  if ("error" in ctx) return { error: ctx.error };
  const { user, supabase } = ctx;

  const candidateId = String(formData.get("candidateId") ?? "").trim();
  if (!candidateId) return { error: "Informe o usuário." };

  const file = formData.get("file");
  if (!(file instanceof File)) return { error: "Selecione um arquivo PDF." };

  const pdfCheck = await validatePdfFile(file, { maxBytes: MAX_BYTES });
  if (!pdfCheck.ok) return { error: pdfValidationError(pdfCheck.reason) };

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", candidateId)
    .maybeSingle();

  if (profileError || !profile) return { error: "Usuário não encontrado." };

  const storagePath = `${candidateId}/${crypto.randomUUID()}.pdf`;
  const originalFileName = file.name.slice(0, 200) || "curriculo.pdf";

  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(storagePath, file, {
    contentType: "application/pdf",
    upsert: false,
  });

  if (uploadError) return { error: `Falha no upload: ${uploadError.message}` };

  const row = {
    user_id: candidateId,
    file_name: originalFileName,
    storage_path: storagePath,
    mime_type: "application/pdf",
    file_size: file.size,
    uploaded_by: user.id,
  };

  const { data: inserted, error: insertError } = await supabase
    .from("user_resume_files")
    .insert(row)
    .select("id")
    .single();

  if (insertError || !inserted) {
    await supabase.storage.from(BUCKET).remove([storagePath]).catch(() => {});
    return { error: `Falha ao salvar: ${insertError?.message ?? "metadata unavailable"}` };
  }

  const { error: notificationError } = await supabase.from("notifications").insert({
    user_id: candidateId,
    title: "Currículo disponível",
    message: `O currículo "${originalFileName}" está disponível na sua aba Currículos.`,
    link: "/dashboard/cv",
  });
  if (notificationError) {
    console.error("[admin-resume-files] notification failed", notificationError.message);
  }

  try {
    await supabase.rpc("admin_record_audit", {
      p_action: "upload_user_resume",
      p_entity_type: "user_resume_files",
      p_entity_id: inserted.id,
      p_previous_values: null,
      p_new_values: row,
      p_reason: `admin ${user.id} uploaded PDF for user ${candidateId}`,
    });
  } catch {
    // The upload already succeeded; audit logging is best-effort.
  }

  revalidateResumePaths(candidateId);
  revalidatePath("/dashboard/notifications");
  return { success: true };
}

/** Admin-only: remove one administrator-provided PDF. */
export async function adminRemoveResumeFileAction(formData: FormData): Promise<AdminResumeFileResult> {
  const ctx = await adminCtx();
  if ("error" in ctx) return { error: ctx.error };
  const { user, supabase } = ctx;

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Informe o arquivo." };

  const { data: existing, error: existingError } = await supabase
    .from("user_resume_files")
    .select("id, user_id, storage_path")
    .eq("id", id)
    .maybeSingle();

  if (existingError) return { error: `Falha ao localizar: ${existingError.message}` };
  if (!existing) return { success: true };

  const row = existing as { id: string; user_id: string; storage_path: string };
  const { error } = await supabase.from("user_resume_files").delete().eq("id", row.id);
  if (error) return { error: `Falha ao remover: ${error.message}` };

  const { error: storageError } = await supabase.storage.from(BUCKET).remove([row.storage_path]);
  if (storageError) {
    revalidateResumePaths(row.user_id);
    return { error: `Falha ao remover arquivo armazenado: ${storageError.message}` };
  }

  try {
    await supabase.rpc("admin_record_audit", {
      p_action: "remove_user_resume",
      p_entity_type: "user_resume_files",
      p_entity_id: row.id,
      p_previous_values: row,
      p_new_values: null,
      p_reason: `admin ${user.id} removed PDF`,
    });
  } catch {
    // Audit logging is best-effort.
  }

  revalidateResumePaths(row.user_id);
  return { success: true };
}
