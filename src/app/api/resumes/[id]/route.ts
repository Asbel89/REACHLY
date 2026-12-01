import { NextResponse, type NextRequest } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { RESUME_BUCKET } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { id } = await params;
  const supabase = await createClient();

  // RLS ensures the user owns the resume or is an administrator.
  const { data: resume } = await supabase
    .from("resumes")
    .select("id, storage_path")
    .eq("id", id)
    .maybeSingle();

  if (!resume?.storage_path) {
    return new NextResponse("Not found", { status: 404 });
  }

  // Force download (Content-Disposition: attachment); never render inline.
  const { data, error } = await supabase.storage
    .from(RESUME_BUCKET)
    .createSignedUrl(resume.storage_path, 60 * 10, { download: true });

  if (error || !data?.signedUrl) {
    return new NextResponse("Not found", { status: 404 });
  }

  return NextResponse.redirect(data.signedUrl);
}
