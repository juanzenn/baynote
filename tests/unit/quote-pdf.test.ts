import { describe, expect, it } from "vitest";

import { buildClientQuote } from "@/lib/calculations/client-quote";
import {
  buildQuotePdfModel,
  quotePdfFilename,
} from "@/lib/calculations/quote-pdf";

describe("buildQuotePdfModel", () => {
  it("maps a folded client quote into a PDF model", () => {
    const quote = buildClientQuote(
      [
        {
          name: "Filtro",
          quantity: "1",
          unitCostCents: 1000,
          markupBps: 1000,
          deliveryCostCents: 250,
        },
      ],
      [{ description: "Cambio", durationMinutes: 60, hourlyRateCents: 4000 }],
    );

    const model = buildQuotePdfModel({
      workshopName: "Taller Norte",
      jobTitle: "Cambio de aceite",
      vehicleLabel: "Toyota Corolla 2018",
      customerName: "Ana Pérez",
      date: "2026-09-28",
      km: 45200,
      description: "Servicio completo",
      ownerNotes: "Traer filtros originales",
      quote,
    });

    expect(model.workshopName).toBe("Taller Norte");
    expect(model.jobTitle).toBe("Cambio de aceite");
    expect(model.dateLabel).toBe("28/09/2026");
    expect(model.kmLabel).toBe("45.200 km");
    expect(model.ownerNotes).toBe("Traer filtros originales");
    expect(model.parts[0]).toMatchObject({
      name: "Filtro",
      brand: null,
      notes: null,
      itemCostCents: 1350,
      lineTotalCents: 1350,
    });
    expect(model.labor[0]).toMatchObject({
      description: "Cambio",
      lineTotalCents: 4000,
    });
    expect(model.labor[0]).not.toHaveProperty("durationMinutes");
    expect(model.totalCents).toBe(5350);
  });

  it("maps part brand and notes into the PDF model", () => {
    const quote = buildClientQuote(
      [
        {
          name: "Filtro",
          brand: "Mann",
          notes: "Traer original",
          quantity: "1",
          unitCostCents: 1000,
          markupBps: 0,
          deliveryCostCents: 0,
        },
      ],
      [],
    );

    const model = buildQuotePdfModel({
      workshopName: "Taller Norte",
      jobTitle: "Servicio",
      date: "2026-09-28",
      km: 1000,
      description: "Cambio",
      quote,
    });

    expect(model.parts[0]).toMatchObject({
      name: "Filtro",
      brand: "Mann",
      notes: "Traer original",
    });
  });

  it("trims empty workshop name and optional fields", () => {
    const quote = buildClientQuote([], []);
    const model = buildQuotePdfModel({
      workshopName: "  ",
      jobTitle: "  ",
      date: "2026-01-05",
      km: 0,
      description: "",
      quote,
    });
    expect(model.workshopName).toBe("—");
    expect(model.jobTitle).toBe("—");
    expect(model.vehicleLabel).toBeNull();
    expect(model.customerName).toBeNull();
    expect(model.ownerNotes).toBeNull();
    expect(model.dateLabel).toBe("05/01/2026");
  });
});

describe("quotePdfFilename", () => {
  it("prefers customer name for the slug", () => {
    expect(
      quotePdfFilename({
        jobTitle: "Cambio",
        customerName: "Ana Pérez",
        dateLabel: "28/09/2026",
      }),
    ).toBe("cotizacion-ana-perez-28-09-2026.pdf");
  });

  it("falls back to job title when there is no customer", () => {
    expect(
      quotePdfFilename({
        jobTitle: "Cambio de aceite",
        customerName: null,
        dateLabel: "01/02/2026",
      }),
    ).toBe("cotizacion-cambio-de-aceite-01-02-2026.pdf");
  });
});

describe("buildQuotePdf", () => {
  it("produces a non-empty PDF blob", async () => {
    const { buildQuotePdf } = await import("@/lib/pdf/quote-pdf");
    const quote = buildClientQuote(
      [
        {
          name: "Filtro de aceite",
          quantity: "1",
          unitCostCents: 1000,
          markupBps: 0,
          deliveryCostCents: 0,
        },
      ],
      [],
    );
    const model = buildQuotePdfModel({
      workshopName: "Taller Norte",
      jobTitle: "Servicio",
      customerName: "Ana",
      date: "2026-09-28",
      km: 1000,
      description: "Cambio de filtro",
      quote,
    });

    const blob = await buildQuotePdf(model, {
      documentTitle: "Cotización",
      customer: "Cliente",
      vehicle: "Vehículo",
      date: "Fecha",
      km: "Km",
      description: "Descripción",
      ownerNotes: "Notas",
      parts: "Repuestos",
      labor: "Mano de obra",
      partsEmpty: "Sin repuestos",
      laborEmpty: "Sin mano de obra",
      quantity: "Cantidad",
      itemCost: "Costo",
      partsSubtotal: "Repuestos",
      laborSubtotal: "Mano de obra",
      total: "Total",
    });

    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBeGreaterThan(100);
  });
});
