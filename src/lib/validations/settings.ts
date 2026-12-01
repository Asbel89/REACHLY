import { z } from "zod";

import type { Translator } from "@/lib/i18n";

const PHONE_PATTERN = /^[+()\d][\d\s().-]{5,24}$/;
const EIRCODE_PATTERN = /^[A-Za-z]\d{2}\s?[A-Za-z0-9]{4}$/;

export function createContactSchema(t: Translator) {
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
      .max(30, t("validation.maxLength", { max: 30 }))
      .refine((value) => value.length === 0 || PHONE_PATTERN.test(value), {
        message: t("validation.phone"),
      }),
    whatsapp: z
      .string()
      .trim()
      .max(30, t("validation.maxLength", { max: 30 }))
      .refine((value) => value.length === 0 || PHONE_PATTERN.test(value), {
        message: t("validation.phone"),
      }),
    location: z
      .string()
      .trim()
      .max(120, t("validation.maxLength", { max: 120 }))
      .refine((value) => value.length === 0 || value.length >= 2, {
        message: t("validation.minLength", { min: 2 }),
      }),
    eircode: z
      .string()
      .trim()
      .max(10, t("validation.maxLength", { max: 10 }))
      .refine((value) => value.length === 0 || EIRCODE_PATTERN.test(value), {
        message: t("validation.eircode"),
      }),
  });
}
