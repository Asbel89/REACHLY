import { getCurrentUser } from "@/lib/auth";
import { safeFileName } from "@/lib/pdf";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "application-files";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { id } = await params;
  const supabase = await createClient();

  // RLS permits the owner or an administrator; it does not reveal other users' files.
  const { data: file } = await supabase
    .from("user_resume_files")
    .select("file_name, storage_path, mime_type")
    .eq("id", id)
    .maybeSingle();

  if (!file?.storage_path) return new Response("Not found", { status: 404 });

  const row = file as { file_name: string; storage_path: string; mime_type: string };
  const { data, error } = await supabase.storage.from(BUCKET).download(row.storage_path);
  if (error || !data) return new Response("Not found", { status: 404 });

  const arrayBuffer = await data.arrayBuffer();
  const safeName = safeFileName(row.file_name, "curriculo.pdf");

  return new Response(arrayBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${safeName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
