import { RealtimeRefresher } from "@/components/realtime-refresher";
import { AppShell } from "@/components/shell/app-shell";
import { getMyProfile, requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const profile = await getMyProfile();

  return (
    <AppShell
      variant="admin"
      user={{
        name: profile?.full_name || user.email || "Admin",
        email: user.email ?? profile?.email ?? "",
      }}
    >
      <RealtimeRefresher
        tables={["applications", "application_history", "profiles", "notifications"]}
      />
      {children}
    </AppShell>
  );
}
