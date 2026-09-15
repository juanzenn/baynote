import { describe, expect, it } from "vitest";

import { buildClientQuote } from "@/lib/calculations/client-quote";

describe("buildClientQuote", () => {
  it("folds markup into item cost and keeps delivery visible", () => {
    const quote = buildClientQuote(
      [
        {
          name: "Filtro",
          quantity: "1",
          unitCostCents: 1000,
          markupBps: 1000, // 10% → 1100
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
      itemCostCents: 1100,
      deliveryCostCents: 250,
      hasDelivery: true,
      lineTotalCents: 1350,
    });
    expect(quote.parts[1]).toMatchObject({
      name: "Aceite",
      itemCostCents: 1000,
      hasDelivery: false,
      lineTotalCents: 1000,
    });
    expect(quote.labor[0]?.lineTotalCents).toBe(4000);
    expect(quote.partsSubtotalCents).toBe(2350);
    expect(quote.laborSubtotalCents).toBe(4000);
    expect(quote.totalCents).toBe(6350);
  });

  it("does not expose a separate workshop upcharge total", () => {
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
    // 20% markup → 1200 item + 100 delivery
    expect(quote.parts[0]?.itemCostCents).toBe(1200);
    expect(quote.totalCents).toBe(1300);
    expect(quote).not.toHaveProperty("partsMarkup");
  });
});
