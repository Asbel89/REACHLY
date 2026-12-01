import { z } from "zod";

import type { Translator } from "@/lib/i18n";

export function createAdminApplicationSchema(t: Translator) {
  return z.object({
    candidateId: z.string().trim().uuid(t("validation.candidateRequired")),
    companyName: z
      .string()
      .trim()
      .min(1, t("validation.companyRequired"))
      .max(160, t("validation.maxLength", { max: 160 })),
    jobPosition: z
      .string()
      .trim()
      .min(1, t("validation.positionRequired"))
      .max(160, t("validation.maxLength", { max: 160 })),
    method: z
      .string()
      .trim()
      .min(1, t("validation.methodRequired"))
      .max(120, t("validation.maxLength", { max: 120 })),
    applicationEmail: z
      .string()
      .trim()
      .max(200, t("validation.maxLength", { max: 200 }))
      .refine((value) => value.length === 0 || z.string().email().safeParse(value).success, {
        message: t("validation.email"),
      }),
    description: z
      .string()
      .trim()
      .max(4000, t("validation.maxLength", { max: 4000 })),
    message: z.string().trim().max(6000, t("validation.maxLength", { max: 6000 })),
    resumeId: z
      .string()
      .trim()
      .max(64)
      .refine((value) => value.length === 0 || z.string().uuid().safeParse(value).success, {
        message: t("validation.invalidOption"),
      }),
    internalNote: z.string().trim().max(4000, t("validation.maxLength", { max: 4000 })),
  });
}

export function createApplicationNoteSchema(t: Translator) {
  return z.object({
    note: z
      .string()
      .trim()
      .min(1, t("validation.noteRequired"))
      .max(4000, t("validation.maxLength", { max: 4000 })),
  });
}
