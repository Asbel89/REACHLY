import { isAdmin, getCurrentUser } from "@/lib/auth";
import { safeFileName } from "@/lib/pdf";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "application-files";

export async function GET(request: Request): Promise<Response> {
  // API route handlers must return 401 (not a login redirect) for unauthenticated calls.
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const supabase = await createClient();
  const url = new URL(request.url);

  const requestedUserId = url.searchParams.get("userId") ?? url.searchParams.get("candidateId") ?? url.searchParams.get("user_id");
  const adminFlag = url.searchParams.get("admin") === "1" || url.searchParams.get("admin") === "true";

  let targetUserId = user.id;

  // Only admin can view another user's file. `adminFlag` is NOT a grant; re-check server-side.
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
  const safeName = safeFileName(row.file_name, "candidaturas.pdf");

  return new Response(arrayBuffer, {
    headers: {
      // CVs are sensitive PDFs: always force download, never render inline. Never sniff types.
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${safeName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
