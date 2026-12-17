import { z } from "zod";

type Translate = (key: string) => string;

export function createLoginSchema(t: Translate) {
  return z.object({
    email: z.string().min(1, t("validation.required")).email(t("validation.email")),
    password: z.string().min(8, t("validation.passwordMin")),
  });
}

export function createRegisterSchema(t: Translate) {
  return z
    .object({
      name: z.string().trim().min(2, t("validation.nameMin")),
      email: z.string().min(1, t("validation.required")).email(t("validation.email")),
      password: z.string().min(8, t("validation.passwordMin")),
      confirmPassword: z.string().min(1, t("validation.required")),
    })
    .refine((values) => values.password === values.confirmPassword, {
      path: ["confirmPassword"],
      message: t("validation.passwordMatch"),
    });
}

export function createForgotPasswordSchema(t: Translate) {
  return z.object({
    email: z.string().min(1, t("validation.required")).email(t("validation.email")),
  });
}

export type LoginValues = z.infer<ReturnType<typeof createLoginSchema>>;
export type RegisterValues = z.infer<ReturnType<typeof createRegisterSchema>>;
export type ForgotPasswordValues = z.infer<ReturnType<typeof createForgotPasswordSchema>>;
