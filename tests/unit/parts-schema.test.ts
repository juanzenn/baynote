import { describe, expect, it } from "vitest";

import { copy } from "@/lib/copy";
import { partFormSchema, partToColumns } from "@/lib/validations/parts";

const base = {
  name: "Filtro de aceite",
  partNumber: "OF-123",
  brand: "Mann",
  quantity: "2",
  unitCostDollars: "12.50",
  markupPercent: "25",
  deliveryCostDollars: "1.50",
  notes: "",
};

describe("part form schema", () => {
  it("accepts a valid part and maps to columns", () => {
    const result = partFormSchema.safeParse(base);
    expect(result.success).toBe(true);
    if (!result.success) return;
    const columns = partToColumns(result.data);
    expect(columns.name).toBe("Filtro de aceite");
    expect(columns.quantity).toBe("2");
    expect(columns.unit_cost_cents).toBe(1250);
    expect(columns.markup_bps).toBe(2500);
    expect(columns.delivery_cost_cents).toBe(150);
    expect(columns.part_number).toBe("OF-123");
  });

  it("rejects blank name", () => {
    const result = partFormSchema.safeParse({ ...base, name: "  " });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(copy.parts.errors.name);
    }
  });

  it("rejects quantity of zero", () => {
    const result = partFormSchema.safeParse({ ...base, quantity: "0" });
    expect(result.success).toBe(false);
  });

  it("rejects negative unit cost", () => {
    const result = partFormSchema.safeParse({
      ...base,
      unitCostDollars: "-1",
    });
    expect(result.success).toBe(false);
  });

  it("rejects negative delivery", () => {
    const result = partFormSchema.safeParse({
      ...base,
      deliveryCostDollars: "-0.01",
    });
    expect(result.success).toBe(false);
  });

  it("accepts zero delivery and fractional quantity", () => {
    const result = partFormSchema.safeParse({
      ...base,
      quantity: "0.5",
      deliveryCostDollars: "0",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(partToColumns(result.data).quantity).toBe("0.5");
      expect(partToColumns(result.data).delivery_cost_cents).toBe(0);
    }
  });
});
