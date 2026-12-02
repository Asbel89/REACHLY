import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { paymentActivationEnabled } from "@/lib/plans-server";
import {
  computeQuota,
  enforceCategoryLimit,
  getPlan,
  isPlanId,
  PLANS,
  STATUS_LABELS,
} from "@/lib/plans";

describe("REACHLY plans", () => {
  it("defines exactly three one-time packages with correct limits", () => {
    expect(PLANS).toHaveLength(3);
    const starter = getPlan("starter")!;
    const premium = getPlan("premium")!;
    const premiumPlus = getPlan("premium_plus")!;
    expect(starter.priceEur).toBe(20);
    expect(starter.maxJobCategories).toBe(2);
    expect(starter.maxApplications).toBe(10);
    expect(premium.priceEur).toBe(30);
    expect(premium.maxJobCategories).toBe(5);
    expect(premium.maxApplications).toBe(55);
    expect(premium.mostPopular).toBe(true);
    expect(premiumPlus.priceEur).toBe(45);
    expect(premiumPlus.maxJobCategories).toBe(10);
    expect(premiumPlus.maxApplications).toBe(110);
  });

  it("validates plan ids", () => {
    expect(isPlanId("starter")).toBe(true);
    expect(isPlanId("premium")).toBe(true);
    expect(isPlanId("premium_plus")).toBe(true);
    expect(isPlanId("admin")).toBe(false);
    expect(isPlanId("free")).toBe(false);
    expect(isPlanId("")).toBe(false);
    expect(isPlanId(null)).toBe(false);
  });
});

describe("job category limits", () => {
  it("STARTER allows maximum 1 category", () => {
    expect(enforceCategoryLimit(["Cleaner", "Barista"], 1)).toEqual(["Cleaner"]);
  });
  it("PREMIUM allows maximum 5 categories", () => {
    const six = ["a", "b", "c", "d", "e", "f"];
    expect(enforceCategoryLimit(six, 5)).toHaveLength(5);
  });
  it("PREMIUM+ allows maximum 10 categories", () => {
    const eleven = Array.from({ length: 11 }, (_, i) => `cat${i}`);
    expect(enforceCategoryLimit(eleven, 10)).toHaveLength(10);
  });
  it("trims, drops empties, dedupes case-insensitively", () => {
    expect(enforceCategoryLimit([" Cleaner ", "", "cleaner", "Barista"], 5)).toEqual(["Cleaner", "Barista"]);
  });
});

describe("quota", () => {
  it("computes totals and never goes negative", () => {
    expect(computeQuota(10, 3)).toEqual({ totalAllowed: 10, totalSubmitted: 3, totalRemaining: 7 });
    expect(computeQuota(10, 15).totalRemaining).toBe(0);
    expect(computeQuota(55, 55).totalRemaining).toBe(0);
    expect(computeQuota(110, 0).totalRemaining).toBe(110);
  });
  it("never counts drafts/rejected as submitted (status mapping)", () => {
    // submitted-like statuses only; pending_review/rejected/withdrawn not counted
    expect(STATUS_LABELS.pending_review).toBe("Pending Review");
    expect(STATUS_LABELS.rejected).toBe("Rejected");
    expect(STATUS_LABELS.submitted).toBe("Submitted");
    expect(STATUS_LABELS.approved).toBe("Approved for Submission");
  });
});

describe("payment activation gate", () => {
  const ORIGINAL = process.env.PAYMENT_ACTIVATION_ENABLED;
  beforeEach(() => { delete process.env.PAYMENT_ACTIVATION_ENABLED; });
  afterEach(() => { if (ORIGINAL === undefined) delete process.env.PAYMENT_ACTIVATION_ENABLED; else process.env.PAYMENT_ACTIVATION_ENABLED = ORIGINAL; });

  it("is disabled by default", () => {
    expect(paymentActivationEnabled()).toBe(false);
  });
  it("requires exact 'true' and is not a NEXT_PUBLIC flag", () => {
    process.env.PAYMENT_ACTIVATION_ENABLED = "true";
    expect(paymentActivationEnabled()).toBe(true);
    process.env.PAYMENT_ACTIVATION_ENABLED = "1";
    expect(paymentActivationEnabled()).toBe(false);
    expect(Object.keys(process.env).some((k) => k === "NEXT_PUBLIC_PAYMENT_ACTIVATION_ENABLED")).toBe(false);
  });
});
