import { describe, expect, it } from "vitest";

import { copy } from "@/lib/copy";
import { customerFormSchema } from "@/lib/validations/customers";

describe("customer form schema", () => {
  it("accepts a name with phone only", () => {
    const result = customerFormSchema.safeParse({
      name: "Ana Pérez",
      phone: "04141234567",
      email: "",
      address: "",
      notes: "",
      preferredContact: "phone",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBeNull();
      expect(result.data.phone).toBe("04141234567");
    }
  });

  it("accepts a name with email only", () => {
    const result = customerFormSchema.safeParse({
      name: "Luis Gómez",
      phone: "",
      email: "luis@example.com",
      address: "Calle 1",
      notes: "Cliente frecuente",
      preferredContact: "email",
    });
    expect(result.success).toBe(true);
  });

  it("rejects name-only (no phone or email)", () => {
    const result = customerFormSchema.safeParse({
      name: "Sin Contacto",
      phone: "",
      email: "",
      address: "",
      notes: "",
      preferredContact: "either",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some(
          (issue) => issue.message === copy.customers.errors.phoneOrEmail,
        ),
      ).toBe(true);
    }
  });

  it("rejects a blank name", () => {
    const result = customerFormSchema.safeParse({
      name: "   ",
      phone: "04140000000",
      email: "",
      address: "",
      notes: "",
      preferredContact: "phone",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(copy.customers.errors.name);
    }
  });

  it("rejects an invalid email", () => {
    const result = customerFormSchema.safeParse({
      name: "Ana",
      phone: "",
      email: "no-es-correo",
      address: "",
      notes: "",
      preferredContact: "email",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some(
          (issue) => issue.message === copy.customers.errors.email,
        ),
      ).toBe(true);
    }
  });
});
