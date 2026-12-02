/**
 * Ordem de Serviço (OS) number.
 *
 * Each account gets a random, unique OS number at creation time (generated in
 * the database; see supabase/migrations/0004_service_order_number.sql). The
 * number is not sensitive; it exists for easy lookup/location of the account
 * (e.g. in the WhatsApp handoff message). Display format: `OS #12345678`.
 */

export type OsNumberLike = string | number | null | undefined;

/** Normalize a stored OS value to its raw digits/string. */
export function normalizeOsNumber(value: OsNumberLike): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

/** Human-friendly OS label. */
export function formatOsNumber(value: OsNumberLike): string {
  const raw = normalizeOsNumber(value);
  return raw ? `OS #${raw}` : "OS #—";
}
