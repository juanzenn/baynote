import { describe, expect, it } from "vitest";

import { copy } from "@/lib/copy";
import { routes, safeAuthNextPath } from "@/lib/routes";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  signInSchema,
  signUpSchema,
  updatePasswordSchema,
} from "@/lib/validations/auth";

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

describe("forgot-password schema", () => {
  it("accepts a valid email", () => {
    const result = forgotPasswordSchema.safeParse({
      email: "taller@example.com",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an empty email", () => {
    const result = forgotPasswordSchema.safeParse({ email: "" });
    expect(result.success).toBe(false);
  });
});

describe("update-password schema", () => {
  it("requires matching passwords of at least 8 characters", () => {
    const result = updatePasswordSchema.safeParse({
      password: "secreto1",
      confirmPassword: "secreto1",
    });
    expect(result.success).toBe(true);
  });

  it("rejects mismatched passwords", () => {
    const result = updatePasswordSchema.safeParse({
      password: "secreto1",
      confirmPassword: "secreto2",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(copy.auth.errors.mismatch);
    }
  });
});

describe("safeAuthNextPath", () => {
  it("keeps same-origin relative paths", () => {
    expect(safeAuthNextPath(routes.updatePassword, routes.home)).toBe(
      routes.updatePassword,
    );
    expect(safeAuthNextPath("/inicio?x=1#y", routes.home)).toBe("/inicio?x=1#y");
  });

  it("rejects absolute and protocol-relative URLs", () => {
    expect(safeAuthNextPath("https://evil.example", routes.home)).toBe(routes.home);
    expect(safeAuthNextPath("//evil.example", routes.home)).toBe(routes.home);
    expect(safeAuthNextPath(null, routes.home)).toBe(routes.home);
  });

  it("rejects backslash and control-char open redirects", () => {
    expect(safeAuthNextPath("/\\evil.com", routes.home)).toBe(routes.home);
    expect(safeAuthNextPath("/\u0000/evil.com", routes.home)).toBe(routes.home);
    expect(safeAuthNextPath("/%5Cevil.com", routes.home)).toBe(routes.home);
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
