/**
 * RBAC.
 *
 * Current DB has public.user_roles.role='admin' only. Super Admin / Financeiro /
 * Suporte / Moderador require a schema extension. Backend must always re-check.
 */

export const ADMIN_ROLES = ["super_admin", "admin", "finance", "support", "moderator"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export function isAdminRole(role: string | null | undefined): boolean {
  return role === "admin" || role === "super_admin";
}

export function can(role: AdminRole, permission: string): boolean {
  if (role === "super_admin") return true;
  if (role === "admin") return true; // current app treats admin as full admin
  if (role === "finance") return permission.startsWith("finance.") || permission.startsWith("reports.financial");
  if (role === "support") return permission.startsWith("support.") || permission.startsWith("notifications.");
  if (role === "moderator") return permission.startsWith("moderation.") || permission.startsWith("applications.moderate");
  return false;
}
