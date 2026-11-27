import type { LiquidationStatus } from "@/lib/economics-types";

/** Statuses that occupy the one-open-per-customer slot. */
export const openLiquidationStatuses = [
  "in_progress",
  "waiting_on_payment",
  "in_review",
] as const satisfies readonly LiquidationStatus[];

export type OpenLiquidationStatus = (typeof openLiquidationStatuses)[number];

export function isOpenLiquidationStatus(
  status: string,
): status is OpenLiquidationStatus {
  return (openLiquidationStatuses as readonly string[]).includes(status);
}

/** Manager may discard any open (non-terminal) liquidación. */
export function canDiscardLiquidation(status: string): boolean {
  return isOpenLiquidationStatus(status);
}

/**
 * After sync drops drafting-attached units, cancel the empty drafting order.
 * Frozen waiting/in_review orders are never auto-cancelled.
 */
export function shouldAutoCancelEmptyDrafting(
  status: string,
  remainingAttachedCount: number,
): boolean {
  return status === "in_progress" && remainingAttachedCount === 0;
}
