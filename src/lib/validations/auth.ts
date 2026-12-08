import { z } from "zod";

import type { Translator } from "@/lib/i18n";

export function createLoginSchema(t: Translator) {
  return z.object({
    email: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      // Bound input size to avoid pathological validation costs (DoS) on untrusted input.
      .max(254, t("validation.maxLength", { max: 254 }))
      .email(t("validation.email")),
    password: z
      .string()
      .min(1, t("validation.required"))
      .max(72, t("validation.maxLength", { max: 72 })),
  });
}

export function createRegisterSchema(t: Translator) {
  return z
    .object({
      fullName: z
        .string()
        .trim()
        .min(1, t("validation.required"))
        .min(2, t("validation.minLength", { min: 2 }))
        .max(120, t("validation.maxLength", { max: 120 })),
      email: z
        .string()
        .trim()
        .min(1, t("validation.required"))
        .email(t("validation.email")),
      password: z
        .string()
        .min(1, t("validation.required"))
        .min(8, t("validation.passwordMin"))
        .max(72, t("validation.maxLength", { max: 72 })),
      confirmPassword: z.string().min(1, t("validation.required")),
    })
    .refine((data) => data.password === data.confirmPassword, {
      path: ["confirmPassword"],
      message: t("validation.passwordMismatch"),
    });
}

export function createForgotPasswordSchema(t: Translator) {
  return z.object({
    email: z
      .string()
      .trim()
      .min(1, t("validation.required"))
      .email(t("validation.email")),
  });
}

export function createUpdatePasswordSchema(t: Translator) {
  return z
    .object({
      password: z
        .string()
        .min(1, t("validation.required"))
        .min(8, t("validation.passwordMin"))
        .max(72, t("validation.maxLength", { max: 72 })),
      confirmPassword: z.string().min(1, t("validation.required")),
    })
    .refine((data) => data.password === data.confirmPassword, {
      path: ["confirmPassword"],
      message: t("validation.passwordMismatch"),
    });
}

export type LoginValues = z.infer<ReturnType<typeof createLoginSchema>>;
export type RegisterValues = z.infer<ReturnType<typeof createRegisterSchema>>;
export type ForgotPasswordValues = z.infer<ReturnType<typeof createForgotPasswordSchema>>;
export type UpdatePasswordValues = z.infer<ReturnType<typeof createUpdatePasswordSchema>>;
