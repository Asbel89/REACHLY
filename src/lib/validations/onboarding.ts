import { z } from "zod";

import type { Translator } from "@/lib/i18n";

const ENGLISH_LEVELS = ["beginner", "elementary", "intermediate", "advanced", "fluent"] as const;
const AVAILABILITY = ["immediately", "within_1_week", "within_2_weeks", "other"] as const;
const WORK_AUTHORIZATION = [
  "eu_citizen",
  "stamp_1",
  "stamp_1g",
  "stamp_2",
  "stamp_4",
  "other",
] as const;
const EMPLOYMENT_TYPES = ["full_time", "part_time", "temporary", "contract"] as const;

const PHONE_PATTERN = /^[+()\d][\d\s().-]{5,24}$/;
const EIRCODE_PATTERN = /^[A-Za-z]\d{2}\s?[A-Za-z0-9]{4}$/;

function enumSchema<T extends readonly [string, ...string[]]>(values: T, t: Translator) {
  return z.enum(values, {
    errorMap: () => ({ message: t("validation.invalidOption") }),
  });
}

export function createPersonalSchema(t: Translator) {
  return z.object({
    fullName: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      .min(2, t("validation.minLength", { min: 2 }))
      .max(120, t("validation.maxLength", { max: 120 })),
    phone: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      .max(30, t("validation.maxLength", { max: 30 }))
      .regex(PHONE_PATTERN, t("validation.phone")),
    whatsapp: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      .max(30, t("validation.maxLength", { max: 30 }))
      .regex(PHONE_PATTERN, t("validation.phone")),
    location: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      .min(2, t("validation.minLength", { min: 2 }))
      .max(120, t("validation.maxLength", { max: 120 })),
    eircode: z
      .string()
      .trim()
      .max(10, t("validation.maxLength", { max: 10 }))
      .refine((value) => value.length === 0 || EIRCODE_PATTERN.test(value), {
        message: t("validation.eircode"),
      }),
  });
}

export function createProfessionalSchema(t: Translator) {
  return z.object({
    experience: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      .min(10, t("validation.minLength", { min: 10 }))
      .max(4000, t("validation.maxLength", { max: 4000 })),
    previousPositions: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      .max(500, t("validation.maxLength", { max: 500 })),
    yearsOfExperience: z
      .union([z.string(), z.number()])
      .refine((value) => {
        const stringValue = typeof value === "number" ? String(value) : value.trim();
        if (stringValue.length === 0) return false;
        const number = Number(stringValue);
        return Number.isInteger(number) && number >= 0 && number <= 70;
      }, t("validation.yearsRange")),
    education: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      .max(1000, t("validation.maxLength", { max: 1000 })),
    skills: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      .max(1000, t("validation.maxLength", { max: 1000 })),
  });
}

export function createPreferencesSchema(t: Translator) {
  return z.object({
    preferredPositions: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      .max(500, t("validation.maxLength", { max: 500 })),
    preferredIndustries: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      .max(500, t("validation.maxLength", { max: 500 })),
    employmentTypes: z
      .array(enumSchema(EMPLOYMENT_TYPES, t))
      .min(1, t("validation.selectAtLeastOne")),
    englishLevel: enumSchema(ENGLISH_LEVELS, t),
    availability: enumSchema(AVAILABILITY, t),
    workAuthorization: enumSchema(WORK_AUTHORIZATION, t),
  });
}

export function createOnboardingSchema(t: Translator) {
  return z.object({
    ...createPersonalSchema(t).shape,
    ...createProfessionalSchema(t).shape,
    ...createPreferencesSchema(t).shape,
    consent: z.boolean().refine((value) => value, t("validation.consentRequired")),
  });
}

export function stepSchema(step: number, t: Translator) {
  if (step === 1) return createPersonalSchema(t);
  if (step === 2) return createProfessionalSchema(t);
  if (step === 3) return createPreferencesSchema(t);
  return createOnboardingSchema(t);
}
