import { redirect } from "next/navigation";

import { RealtimeRefresher } from "@/components/realtime-refresher";
import { AppShell } from "@/components/shell/app-shell";
import { getMyProfile, isCurrentUserAdmin, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  if (await isCurrentUserAdmin()) redirect("/admin");

  const profile = await getMyProfile();
  if (!profile || profile.profile_status !== "submitted") redirect("/onboarding");

  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("is_read", false);

  return (
    <AppShell
      variant="candidate"
      user={{
        name: profile.full_name,
        email: user.email ?? profile.email,
      }}
      unreadCount={count ?? 0}
    >
      <RealtimeRefresher
        tables={["applications", "application_history", "notifications"]}
      />
      {children}
    </AppShell>
  );
}
