import { describe, expect, it } from "vitest";

import {
  APPLICATION_STATUSES,
  STATUS_TRANSITIONS,
  WITHDRAWABLE_STATUSES,
  canTransition,
  isApplicationStatus,
  requiresSubmissionDate,
  type ApplicationStatus,
} from "@/lib/constants";

describe("application status model", () => {
  it("exposes every status in the transition map", () => {
    for (const status of APPLICATION_STATUSES) {
      expect(STATUS_TRANSITIONS[status], status).toBeDefined();
    }
  });

  it("only allows real transitions", () => {
    expect(canTransition("pending_review", "approved")).toBe(true);
    expect(canTransition("pending_review", "rejected")).toBe(true);
    expect(canTransition("pending_review", "withdrawn")).toBe(true);

    expect(canTransition("pending_review", "submitted")).toBe(false);
    expect(canTransition("approved", "submitted")).toBe(true);
    expect(canTransition("submitted", "viewed_confirmed")).toBe(true);
    expect(canTransition("submitted", "approved")).toBe(false);
  });

  it("treats rejected and withdrawn as terminal", () => {
    expect(STATUS_TRANSITIONS.rejected).toEqual([]);
    expect(STATUS_TRANSITIONS.withdrawn).toEqual([]);
  });

  it("keeps the transition graph acyclic by never returning to earlier states", () => {
    const backwardPairs: Array<[ApplicationStatus, ApplicationStatus]> = [
      ["submitted", "pending_review"],
      ["submitted", "approved"],
      ["viewed_confirmed", "submitted"],
      ["response_received", "viewed_confirmed"],
      ["interview_scheduled", "response_received"],
      ["approved", "pending_review"],
    ];

    for (const [from, to] of backwardPairs) {
      expect(canTransition(from, to), `${from} -> ${to}`).toBe(false);
    }
  });

  it("only allows withdrawal before submission", () => {
    expect(WITHDRAWABLE_STATUSES).toEqual(["pending_review", "approved"]);
    expect(WITHDRAWABLE_STATUSES).not.toContain("submitted");
  });

  it("requires a submission date only for sent states", () => {
    expect(requiresSubmissionDate("submitted")).toBe(true);
    expect(requiresSubmissionDate("viewed_confirmed")).toBe(true);
    expect(requiresSubmissionDate("response_received")).toBe(true);
    expect(requiresSubmissionDate("interview_scheduled")).toBe(true);

    expect(requiresSubmissionDate("pending_review")).toBe(false);
    expect(requiresSubmissionDate("approved")).toBe(false);
    expect(requiresSubmissionDate("rejected")).toBe(false);
    expect(requiresSubmissionDate("withdrawn")).toBe(false);
  });

  it("validates status strings", () => {
    expect(isApplicationStatus("pending_review")).toBe(true);
    expect(isApplicationStatus("interview_scheduled")).toBe(true);
    expect(isApplicationStatus("sent")).toBe(false);
    expect(isApplicationStatus(null)).toBe(false);
  });
});
