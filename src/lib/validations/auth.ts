import { z } from "zod";

import { copy } from "@/lib/copy";
import { workshopSettingsSchema } from "@/lib/validations/settings";

const emailField = z
  .string()
  .trim()
  .min(1, copy.auth.errors.required)
  .email(copy.auth.errors.invalidEmail);

const passwordField = z
  .string()
  .min(1, copy.auth.errors.required)
  .min(8, copy.auth.errors.minPassword);

/** Workshop fields at signup: same shape as Ajustes, but nombre del taller is required. */
const signupWorkshopFields = workshopSettingsSchema.extend({
  workshopName: z
    .string()
    .trim()
    .min(1, copy.auth.errors.required)
    .max(120, copy.settings.errors.workshopName),
});

export const signInSchema = z.object({
  email: emailField,
  password: z.string().min(1, copy.auth.errors.required),
});

export const signUpSchema = signupWorkshopFields
  .extend({
    email: emailField,
    password: passwordField,
    confirmPassword: z.string().min(1, copy.auth.errors.required),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: copy.auth.errors.mismatch,
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, copy.auth.errors.required),
    newPassword: passwordField,
    confirmNewPassword: z.string().min(1, copy.auth.errors.required),
  })
  .refine((value) => value.newPassword === value.confirmNewPassword, {
    message: copy.auth.errors.mismatch,
    path: ["confirmNewPassword"],
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: copy.settings.errors.samePassword,
    path: ["newPassword"],
  });

export type SignInValues = z.infer<typeof signInSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
