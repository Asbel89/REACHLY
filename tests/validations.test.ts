import { describe, expect, it } from "vitest";

import { createTranslator } from "@/lib/i18n";
import { messages } from "@/lib/i18n/messages";
import { createAdminApplicationSchema } from "@/lib/validations/admin";
import {
  createLoginSchema,
  createRegisterSchema,
  createUpdatePasswordSchema,
} from "@/lib/validations/auth";
import {
  createPersonalSchema,
  createPreferencesSchema,
  createOnboardingSchema,
  stepSchema,
} from "@/lib/validations/onboarding";
import { createContactSchema } from "@/lib/validations/settings";

const t = createTranslator(messages.pt);

describe("auth schemas", () => {
  it("accepts a valid login", () => {
    const result = createLoginSchema(t).safeParse({
      email: "ana@example.com",
      password: "secret",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid emails", () => {
    const result = createLoginSchema(t).safeParse({
      email: "not-an-email",
      password: "secret",
    });
    expect(result.success).toBe(false);
  });

  it("rejects mismatched registration passwords", () => {
    const result = createRegisterSchema(t).safeParse({
      fullName: "Ana Silva",
      email: "ana@example.com",
      password: "password123",
      confirmPassword: "password456",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["confirmPassword"]);
    }
  });

  it("rejects short passwords", () => {
    const result = createUpdatePasswordSchema(t).safeParse({
      password: "short",
      confirmPassword: "short",
    });
    expect(result.success).toBe(false);
  });
});

describe("onboarding schemas", () => {
  const fullProfile = {
    fullName: "Ana Silva",
    phone: "+353 89 123 4567",
    whatsapp: "+353 89 123 4567",
    location: "Dublin",
    eircode: "D02 X285",
    experience: "Ten years of experience in logistics and warehouse operations.",
    previousPositions: "Warehouse operative",
    yearsOfExperience: "8",
    education: "Logistics degree",
    skills: "Forklift, SAP, inventory control",
    preferredPositions: "Warehouse operative",
    preferredIndustries: "Logistics",
    employmentTypes: ["full_time"],
    englishLevel: "advanced",
    availability: "immediately",
    workAuthorization: "stamp_1",
    consent: true,
  };

  it("accepts a complete submitted profile", () => {
    const result = createOnboardingSchema(t).safeParse(fullProfile);
    expect(result.success).toBe(true);
  });

  it("requires consent", () => {
    const result = createOnboardingSchema(t).safeParse({ ...fullProfile, consent: false });
    expect(result.success).toBe(false);
  });

  it("validates the eircode format when provided", () => {
    const schema = createPersonalSchema(t);
    expect(
      schema.safeParse({
        fullName: "Ana Silva",
        phone: "+353 89 123 4567",
        whatsapp: "+353 89 123 4567",
        location: "Dublin",
        eircode: "",
      }).success,
    ).toBe(true);

    expect(
      schema.safeParse({
        fullName: "Ana Silva",
        phone: "+353 89 123 4567",
        whatsapp: "+353 89 123 4567",
        location: "Dublin",
        eircode: "DUBLIN",
      }).success,
    ).toBe(false);
  });

  it("requires at least one employment type", () => {
    const result = createPreferencesSchema(t).safeParse({
      preferredPositions: "Warehouse",
      preferredIndustries: "Logistics",
      employmentTypes: [],
      englishLevel: "advanced",
      availability: "immediately",
      workAuthorization: "stamp_1",
    });
    expect(result.success).toBe(false);
  });

  it("routes steps to the right schema", () => {
    expect(stepSchema(1, t).safeParse({ fullName: "Ana" }).success).toBe(false);
    expect(stepSchema(5, t).safeParse(fullProfile).success).toBe(true);
  });
});

describe("admin application schema", () => {
  it("accepts a well-formed application", () => {
    const result = createAdminApplicationSchema(t).safeParse({
      candidateId: "3f6f0d4e-7d1c-4a70-9b8e-8a2a5f4f6b10",
      companyName: "Example Logistics Ltd.",
      jobPosition: "Warehouse Operative",
      method: "Email",
      applicationEmail: "jobs@example.ie",
      description: "Role details",
      message: "Hello",
      resumeId: "",
      internalNote: "",
    });
    expect(result.success).toBe(true);
  });

  it("requires a valid candidate id and company", () => {
    const result = createAdminApplicationSchema(t).safeParse({
      candidateId: "not-a-uuid",
      companyName: "",
      jobPosition: "Warehouse Operative",
      method: "Email",
      applicationEmail: "",
      description: "",
      message: "",
      resumeId: "",
      internalNote: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("contact schema", () => {
  it("allows empty optional fields", () => {
    const result = createContactSchema(t).safeParse({
      fullName: "Ana Silva",
      phone: "",
      whatsapp: "",
      location: "",
      eircode: "",
    });
    expect(result.success).toBe(true);
  });

  it("rejects malformed phone numbers", () => {
    const result = createContactSchema(t).safeParse({
      fullName: "Ana Silva",
      phone: "abc",
      whatsapp: "",
      location: "",
      eircode: "",
    });
    expect(result.success).toBe(false);
  });
});
