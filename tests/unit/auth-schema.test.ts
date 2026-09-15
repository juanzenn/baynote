import { describe, expect, it } from "vitest";

import { copy } from "@/lib/copy";
import { changePasswordSchema, signInSchema, signUpSchema } from "@/lib/validations/auth";

const validWorkshop = {
  displayName: "Ana",
  workshopName: "Taller El Motor",
  markupPercent: "15",
  laborRateDollars: "24.50",
};

describe("sign-in schema", () => {
  it("accepts a valid email and password", () => {
    const result = signInSchema.safeParse({
      email: "taller@example.com",
      password: "secret",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid email", () => {
    const result = signInSchema.safeParse({
      email: "no-es-correo",
      password: "secret",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(copy.auth.errors.invalidEmail);
    }
  });

  it("requires a password", () => {
    const result = signInSchema.safeParse({
      email: "taller@example.com",
      password: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("sign-up schema", () => {
  it("requires matching passwords of at least 8 characters and workshop fields", () => {
    const result = signUpSchema.safeParse({
      email: "taller@example.com",
      password: "secreto1",
      confirmPassword: "secreto1",
      ...validWorkshop,
    });
    expect(result.success).toBe(true);
  });

  it("rejects a short password", () => {
    const result = signUpSchema.safeParse({
      email: "taller@example.com",
      password: "corto",
      confirmPassword: "corto",
      ...validWorkshop,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.message === copy.auth.errors.minPassword)).toBe(
        true,
      );
    }
  });

  it("rejects mismatched passwords", () => {
    const result = signUpSchema.safeParse({
      email: "taller@example.com",
      password: "secreto1",
      confirmPassword: "secreto2",
      ...validWorkshop,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(copy.auth.errors.mismatch);
    }
  });

  it("requires a workshop name", () => {
    const result = signUpSchema.safeParse({
      email: "taller@example.com",
      password: "secreto1",
      confirmPassword: "secreto1",
      displayName: "Ana",
      workshopName: "   ",
      markupPercent: "0",
      laborRateDollars: "0",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.message === copy.auth.errors.required)).toBe(
        true,
      );
    }
  });

  it("requires a display name", () => {
    const result = signUpSchema.safeParse({
      email: "taller@example.com",
      password: "secreto1",
      confirmPassword: "secreto1",
      displayName: "   ",
      workshopName: "Mi taller",
      markupPercent: "0",
      laborRateDollars: "0",
    });
    expect(result.success).toBe(false);
  });

  it("allows zero markup and labor rate", () => {
    const result = signUpSchema.safeParse({
      email: "taller@example.com",
      password: "secreto1",
      confirmPassword: "secreto1",
      displayName: "Ana",
      workshopName: "Mi taller",
      markupPercent: "0",
      laborRateDollars: "0",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid markup percent", () => {
    const result = signUpSchema.safeParse({
      email: "taller@example.com",
      password: "secreto1",
      confirmPassword: "secreto1",
      displayName: "Ana",
      workshopName: "Mi taller",
      markupPercent: "nope",
      laborRateDollars: "0",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(copy.settings.errors.markup);
    }
  });
});

describe("change-password schema", () => {
  it("rejects the same current and new password", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: "secreto1",
      newPassword: "secreto1",
      confirmNewPassword: "secreto1",
    });
    expect(result.success).toBe(false);
  });
});
