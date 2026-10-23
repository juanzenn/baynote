import { describe, expect, it } from "vitest";

import { buildClientQuote } from "@/lib/calculations/client-quote";

describe("buildClientQuote", () => {
  it("folds markup and delivery into item cost", () => {
    const quote = buildClientQuote(
      [
        {
          name: "Filtro",
          quantity: "1",
          unitCostCents: 1000,
          markupBps: 1000, // 10% → 1100 + 250 delivery → 1350
          deliveryCostCents: 250,
        },
        {
          name: "Aceite",
          brand: "X",
          quantity: "2",
          unitCostCents: 500,
          markupBps: 0,
          deliveryCostCents: 0,
        },
      ],
      [{ description: "Cambio", durationMinutes: 60, hourlyRateCents: 4000 }],
    );

    expect(quote.parts).toHaveLength(2);
    expect(quote.parts[0]).toMatchObject({
      name: "Filtro",
      itemCostCents: 1350,
      lineTotalCents: 1350,
    });
    expect(quote.parts[0]).not.toHaveProperty("deliveryCostCents");
    expect(quote.parts[0]).not.toHaveProperty("hasDelivery");
    expect(quote.parts[1]).toMatchObject({
      name: "Aceite",
      itemCostCents: 1000,
      lineTotalCents: 1000,
    });
    expect(quote.labor[0]?.lineTotalCents).toBe(4000);
    expect(quote.partsSubtotalCents).toBe(2350);
    expect(quote.laborSubtotalCents).toBe(4000);
    expect(quote.totalCents).toBe(6350);
  });

  it("does not expose a separate workshop upcharge or delivery total", () => {
    const quote = buildClientQuote(
      [
        {
          name: "Pieza",
          quantity: "1",
          unitCostCents: 1000,
          markupBps: 2000,
          deliveryCostCents: 100,
        },
      ],
      [],
    );
    // 20% markup → 1200 item + 100 delivery, folded into the same cost
    expect(quote.parts[0]?.itemCostCents).toBe(1300);
    expect(quote.parts[0]?.lineTotalCents).toBe(1300);
    expect(quote.totalCents).toBe(1300);
    expect(quote).not.toHaveProperty("partsMarkup");
    expect(quote).not.toHaveProperty("partsDelivery");
  });

  it("passes through part brand and notes", () => {
    const quote = buildClientQuote(
      [
        {
          name: "Filtro",
          brand: "Mann",
          notes: "Original OEM",
          quantity: "1",
          unitCostCents: 1000,
          markupBps: 0,
          deliveryCostCents: 0,
        },
        {
          name: "Aceite",
          notes: "   ",
          quantity: "1",
          unitCostCents: 500,
          markupBps: 0,
          deliveryCostCents: 0,
        },
      ],
      [],
    );

    expect(quote.parts[0]).toMatchObject({
      name: "Filtro",
      brand: "Mann",
      notes: "Original OEM",
    });
    expect(quote.parts[1]).toMatchObject({
      name: "Aceite",
      brand: null,
      notes: null,
    });
  });
});
