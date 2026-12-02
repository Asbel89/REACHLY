import { requireUser, isAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "application-files";

export async function GET(request: Request): Promise<Response> {
  const user = await requireUser();
  const supabase = await createClient();
  const url = new URL(request.url);

  const requestedUserId = url.searchParams.get("userId") ?? url.searchParams.get("candidateId") ?? url.searchParams.get("user_id");
  const adminFlag = url.searchParams.get("admin") === "1" || url.searchParams.get("admin") === "true";

  let targetUserId = user.id;

  // Only admin can view another user's file.
  if (requestedUserId || adminFlag) {
    if (!(await isAdmin(supabase, user.id))) return new Response("Forbidden", { status: 403 });
    targetUserId = requestedUserId ?? user.id;
  }

  const { data: file } = await supabase
    .from("candidate_application_files")
    .select("file_name, storage_path, mime_type")
    .eq("user_id", targetUserId)
    .maybeSingle();

  if (!file) return new Response("Not found", { status: 404 });

  const row = file as { file_name: string; storage_path: string; mime_type: string };
  const { data, error } = await supabase.storage.from(BUCKET).download(row.storage_path);
  if (error || !data) return new Response("Not found", { status: 404 });

  const arrayBuffer = await data.arrayBuffer();
  const safeName = row.file_name.replace(/[^a-zA-Z0-9._-]/g, "_");

  return new Response(arrayBuffer, {
    headers: {
      "Content-Type": row.mime_type || "application/pdf",
      "Content-Disposition": `inline; filename="${safeName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
