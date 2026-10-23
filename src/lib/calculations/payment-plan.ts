import { roundHalfUp } from "@/lib/money";

/** 100% in basis points. */
export const FULL_PERCENT_BPS = 10_000;

/**
 * Allocate whole cents across installments from percentages (bps).
 * Each row except the last uses round-half-up; the last gets the remainder
 * so the sum always equals `orderTotalCents`.
 */
export function allocateInstallmentCents(
  orderTotalCents: number,
  percentBpsList: number[],
): number[] {
  if (
    !Number.isInteger(orderTotalCents) ||
    orderTotalCents <= 0 ||
    percentBpsList.length === 0
  ) {
    throw new Error("invalid_allocation_input");
  }

  const bpsSum = percentBpsList.reduce((sum, bps) => sum + bps, 0);
  if (bpsSum !== FULL_PERCENT_BPS) {
    throw new Error("percent_bps_must_sum_100");
  }

  for (const bps of percentBpsList) {
    if (!Number.isInteger(bps) || bps <= 0 || bps > FULL_PERCENT_BPS) {
      throw new Error("invalid_percent_bps");
    }
  }

  if (percentBpsList.length === 1) {
    return [orderTotalCents];
  }

  const amounts: number[] = [];
  let allocated = 0;
  for (let i = 0; i < percentBpsList.length - 1; i += 1) {
    const amount = roundHalfUp(orderTotalCents * percentBpsList[i]!, FULL_PERCENT_BPS);
    amounts.push(amount);
    allocated += amount;
  }

  const last = orderTotalCents - allocated;
  if (last <= 0) {
    throw new Error("installment_amount_non_positive");
  }
  amounts.push(last);
  return amounts;
}

/** Sum of paid installment amounts (whole cents). */
export function paidToDateCents(
  installments: { status: string; amountCents: number; paidAmountCents?: number | null }[],
): number {
  return installments.reduce((sum, row) => {
    if (row.status !== "paid") {
      return sum;
    }
    const paid =
      typeof row.paidAmountCents === "number" && row.paidAmountCents > 0
        ? row.paidAmountCents
        : row.amountCents;
    return sum + paid;
  }, 0);
}

export function remainingCents(
  orderTotalCents: number,
  installments: { status: string; amountCents: number; paidAmountCents?: number | null }[],
): number {
  return Math.max(0, orderTotalCents - paidToDateCents(installments));
}

/** Next pending/waiting/in_review installment by sequence. */
export function nextInstallmentDueOn(
  installments: { status: string; seq: number; dueOn: string }[],
): string | null {
  const open = installments
    .filter((row) =>
      row.status === "waiting_on_payment" ||
      row.status === "in_review" ||
      row.status === "pending",
    )
    .sort((a, b) => a.seq - b.seq);
  return open[0]?.dueOn ?? null;
}
