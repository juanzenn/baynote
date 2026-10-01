import type { PayableOweKind } from "@/lib/economics-types";

export type ResumenKindTotals = {
  partBaseCents: number;
  partMarkupCents: number;
  partDeliveryCents: number;
  laborCents: number;
};

/**
 * Sum owe / shop lines by kind (integer cents).
 * `part_base` is shop recovery history — not Caja cash and not a payable.
 */
export function resumenKindTotals(
  lines: ReadonlyArray<{ kind: PayableOweKind; amountCents: number }>,
): ResumenKindTotals {
  const totals: ResumenKindTotals = {
    partBaseCents: 0,
    partMarkupCents: 0,
    partDeliveryCents: 0,
    laborCents: 0,
  };

  for (const line of lines) {
    if (line.amountCents <= 0) continue;
    switch (line.kind) {
      case "part_base":
        totals.partBaseCents += line.amountCents;
        break;
      case "part_markup":
        totals.partMarkupCents += line.amountCents;
        break;
      case "part_delivery":
        totals.partDeliveryCents += line.amountCents;
        break;
      case "labor":
        totals.laborCents += line.amountCents;
        break;
    }
  }

  return totals;
}

/**
 * Parts (base recovery) vs profit-like amounts that entered the cash loop
 * (markup + delivery + labor). Base is never withdrawable as utilidad.
 */
export function partsVsProfitCents(totals: ResumenKindTotals): {
  partsCents: number;
  profitCents: number;
} {
  return {
    partsCents: totals.partBaseCents,
    profitCents:
      totals.partMarkupCents + totals.partDeliveryCents + totals.laborCents,
  };
}

/** Sum member self earnings (assigned + paid lines for one member). */
export function memberEarningsCents(
  lines: ReadonlyArray<{ amountCents: number; status: string }>,
): { unpaidCents: number; paidCents: number } {
  let unpaidCents = 0;
  let paidCents = 0;
  for (const line of lines) {
    if (line.amountCents <= 0) continue;
    if (line.status === "assigned") unpaidCents += line.amountCents;
    else if (line.status === "paid") paidCents += line.amountCents;
  }
  return { unpaidCents, paidCents };
}
