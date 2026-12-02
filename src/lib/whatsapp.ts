import "server-only";

/**
 * WhatsApp handoff.
 *
 * REACHLY does NOT forward users to Stripe (or any payment processor). After a
 * user picks a plan, they are sent to the owner's WhatsApp with a pre-filled
 * message that includes the chosen plan and their Ordem de Serviço (OS) number
 * for easy location.
 *
 * The owner's WhatsApp number is not a secret; it is read from the server-only
 * `WHATSAPP_NUMBER` env var (a `NEXT_PUBLIC_WHATSAPP_NUMBER` fallback is
 * accepted for convenience). Use international format; digits only is safest
 * for `wa.me`, e.g. `+353871234567` or `353871234567`.
 */

import { formatOsNumber, type OsNumberLike } from "@/lib/os";
import type { PlanDef } from "@/lib/plans";

const WHATSAPP_BASE_URL = "https://wa.me";

/** Read + normalize the configured WhatsApp number to digits (no `+`, spaces, dashes). */
export function getWhatsAppNumber(): string | null {
  const raw =
    process.env.WHATSAPP_NUMBER?.trim() ||
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim() ||
    "";
  if (!raw) return null;

  // `wa.me` expects international format digits with no `+`. Accept `00` prefix.
  const digits = raw.replace(/\D/g, "").replace(/^00/, "");
  return digits.length > 0 ? digits : null;
}

/** Whether a WhatsApp destination is configured. */
export function whatsAppConfigured(): boolean {
  return getWhatsAppNumber() !== null;
}

export interface WhatsAppPlanMessageOptions {
  plan: PlanDef;
  osNumber?: OsNumberLike;
  userName?: string | null;
  userEmail?: string | null;
}

/** Build the pre-filled WhatsApp message for a chosen plan. */
export function buildWhatsAppPlanMessage(opts: WhatsAppPlanMessageOptions): string {
  const { plan, osNumber, userName, userEmail } = opts;
  const lines = [
    "Olá! Quero escolher meu plano no REACHLY.",
    "",
    `${formatOsNumber(osNumber)}`,
    `Plano escolhido: ${plan.name} (${plan.id})`,
    `Preço: €${plan.priceEur} (one-time)`,
    `Categorias: ${plan.maxJobCategories}`,
    `Candidaturas: ${plan.maxApplications}`,
  ];

  const name = userName?.trim();
  const email = userEmail?.trim();
  if (name) lines.push(`Nome: ${name}`);
  if (email) lines.push(`E-mail: ${email}`);

  return lines.join("\n");
}

/** Build a `https://wa.me/<number>?text=...` URL for a chosen plan. */
export function buildWhatsAppPlanUrl(opts: WhatsAppPlanMessageOptions & { number: string }): string {
  const number = opts.number.replace(/\D/g, "").replace(/^00/, "");
  const text = buildWhatsAppPlanMessage(opts);
  return `${WHATSAPP_BASE_URL}/${number}?text=${encodeURIComponent(text)}`;
}
