import { describe, expect, it } from "vitest";

import { copy } from "@/lib/copy";
import { paymentMethodKinds } from "@/lib/economics-types";
import { memberPaymentMethodsSchema } from "@/lib/validations/member-payment-methods";
import { providerFormSchema } from "@/lib/validations/providers";

function emptyMethods(enabledKind?: (typeof paymentMethodKinds)[number]) {
  return paymentMethodKinds.map((kind) => ({
    kind,
    enabled: kind === enabledKind,
    banco: kind === "pago_movil" || kind === "transferencia" ? "Banesco" : "",
    telefono: kind === "pago_movil" ? "04141234567" : "",
    cedula: kind === "pago_movil" || kind === "transferencia" ? "V123" : "",
    numeroCuenta: kind === "transferencia" ? "0102" : "",
    email: kind === "zelle" ? "a@b.com" : "",
    binanceId: kind === "binance" ? "id" : "",
  }));
}

describe("memberPaymentMethodsSchema", () => {
  it("requires a member uuid", () => {
    const parsed = memberPaymentMethodsSchema.safeParse({
      memberUserId: "not-a-uuid",
      methods: emptyMethods(),
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts a full methods batch", () => {
    const parsed = memberPaymentMethodsSchema.safeParse({
      memberUserId: "11111111-1111-4111-8111-111111111111",
      methods: emptyMethods("efectivo"),
    });
    expect(parsed.success).toBe(true);
  });
});

describe("providerFormSchema", () => {
  it("rejects when no destination is enabled", () => {
    const parsed = providerFormSchema.safeParse({
      name: "Delivery Carlos",
      kind: "delivery",
      notes: "",
      methods: emptyMethods(),
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues[0]?.message).toBe(
        copy.paymentMethods.errors.requireEnabled,
      );
    }
  });

  it("accepts a provider with an enabled efectivo destination", () => {
    const parsed = providerFormSchema.safeParse({
      name: "Delivery Carlos",
      kind: "delivery",
      notes: "WhatsApp",
      methods: emptyMethods("efectivo"),
    });
    expect(parsed.success).toBe(true);
  });

  it("requires name", () => {
    const parsed = providerFormSchema.safeParse({
      name: "  ",
      kind: "parts_store",
      notes: "",
      methods: emptyMethods("efectivo"),
    });
    expect(parsed.success).toBe(false);
  });
});
