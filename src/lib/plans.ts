/**
 * REACHLY subscription plans (one-time packages, NOT recurring subscriptions).
 * Pure, shared constants + helpers. No secrets. No payment processing.
 * Server-side authorization must ALWAYS re-check limits against the database;
 * these constants are for UX + defense-in-depth, never the sole enforcement.
 */

export const PLAN_IDS = ["starter", "premium", "premium_plus"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export interface PlanDef {
  id: PlanId;
  name: string; // display name
  priceEur: number; // one-time package price, not recurring
  maxJobCategories: number;
  maxApplications: number;
  mostPopular?: boolean;
  /** Stripe Payment Link (public buy.stripe.com). Redirected to on plan selection. */
  stripePaymentLink?: string;
  features: string[];
}

export const HUMAN_REVIEW_TITLE = "Every application is reviewed by a real person.";

export const HUMAN_REVIEW_COPY =
  "At REACHLY, applications are not sent blindly or through automated mass submissions.\n\n" +
  "Each application is manually reviewed by our team before being submitted to real recruiters and companies.\n\n" +
  "We focus on matching your professional profile with relevant job opportunities.\n\n" +
  "Please note: Purchasing a plan does not guarantee job offers, interviews or responses from employers. " +
  "The number of applications included in your plan represents the maximum number of applications we will prepare and submit, " +
  "subject to your profile, suitability and available opportunities.";

/** Legal/payment gate copy. Payment stays disabled until this is satisfied. */
export const LEGAL_GATE =
  "The proposed paid candidate-facing job application service must not be commercially activated until qualified " +
  "Irish legal advice confirms that the business model is lawful and identifies any employment agency licensing or " +
  "fee restrictions that apply. These are one-time package prices, not recurring subscriptions.";

export const AWAITING_ACTIVATION = "Awaiting activation";

export const JOB_CATEGORY_EXAMPLES = [
  "Cleaner",
  "Warehouse Operative",
  "Kitchen Porter",
  "Barista",
  "Retail Assistant",
  "Customer Service",
  "Office Administrator",
  "IT Support",
  "Production Operative",
  "Hotel Housekeeper",
  "Accommodation Assistant",
  "Check-in Agent",
  "General Operative",
] as const;

const BASE_FEATURES = [
  "Human review before every application submission.",
  "Applications submitted to real recruiters and companies.",
  "Application tracking in your candidate dashboard.",
  "Email response tracking when the email integration is configured.",
];

export const PLANS: PlanDef[] = [
  {
    id: "starter",
    name: "STARTER",
    priceEur: 5,
    stripePaymentLink: "https://buy.stripe.com/test_fZudR9fXU5pM9Ig7TW2sM00",
    maxJobCategories: 1,
    maxApplications: 10,
    features: [
      "Maximum 1 selected job category.",
      "Maximum 10 applications.",
      ...BASE_FEATURES,
    ],
  },
  {
    id: "premium",
    name: "PREMIUM",
    priceEur: 10,
    stripePaymentLink: "https://buy.stripe.com/test_6oUeVd3b8cSe4nW4HK2sM01",
    maxJobCategories: 5,
    maxApplications: 55,
    mostPopular: true,
    features: [
      "Maximum 5 selected job categories.",
      "Maximum 55 applications.",
      ...BASE_FEATURES,
    ],
  },
  {
    id: "premium_plus",
    name: "PREMIUM+",
    priceEur: 15,
    stripePaymentLink: "https://buy.stripe.com/test_bJe00j130f0mdYw3DG2sM02",
    maxJobCategories: 10,
    maxApplications: 110,
    features: [
      "Maximum 10 selected job categories.",
      "Maximum 110 applications.",
      ...BASE_FEATURES,
      "Priority in the internal application review queue, if operationally feasible.",
    ],
  },
];

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === "string" && (PLAN_IDS as readonly string[]).includes(value);
}

export function getPlan(id: string | null | undefined): PlanDef | undefined {
  if (!id) return undefined;
  return PLANS.find((p) => p.id === id);
}

/** Clamp/normalize a requested category selection to the plan limit. */
export function enforceCategoryLimit(selected: string[], maxJobCategories: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of selected) {
    if (typeof raw !== "string") continue;
    const cat = raw.trim().slice(0, 120);
    if (cat.length === 0) continue;
    const key = cat.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cat);
    if (out.length >= maxJobCategories) break;
  }
  return out;
}

export function categoryLimitMessage(maxJobCategories: number): string {
  return `Your plan allows a maximum of ${maxJobCategories} job ${maxJobCategories === 1 ? "category" : "categories"}.`;
}

/** Pure quota computation. `totalRemaining` is never negative. */
export function computeQuota(totalAllowed: number, totalSubmitted: number): {
  totalAllowed: number;
  totalSubmitted: number;
  totalRemaining: number;
} {
  const allowed = Number.isFinite(totalAllowed) ? Math.max(0, Math.floor(totalAllowed)) : 0;
  const submitted = Number.isFinite(totalSubmitted) ? Math.max(0, Math.floor(totalSubmitted)) : 0;
  return { totalAllowed: allowed, totalSubmitted: submitted, totalRemaining: Math.max(0, allowed - submitted) };
}

/** Suggested status labels mapped to existing REACHLY application statuses. */
export const STATUS_LABELS: Record<string, string> = {
  pending_review: "Pending Review",
  requires_review: "Requires Review",
  approved: "Approved for Submission",
  approved_for_submission: "Approved for Submission",
  submitted: "Submitted",
  viewed_confirmed: "Submitted",
  response_received: "Response Received",
  interview_scheduled: "Interview Scheduled",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

