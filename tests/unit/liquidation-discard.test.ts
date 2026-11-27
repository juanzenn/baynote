import { describe, expect, it } from "vitest";

import {
  canDiscardLiquidation,
  isOpenLiquidationStatus,
  shouldAutoCancelEmptyDrafting,
} from "@/lib/liquidation-discard";

describe("liquidation discard helpers", () => {
  it("treats only drafting / waiting / review as open", () => {
    expect(isOpenLiquidationStatus("in_progress")).toBe(true);
    expect(isOpenLiquidationStatus("waiting_on_payment")).toBe(true);
    expect(isOpenLiquidationStatus("in_review")).toBe(true);
    expect(isOpenLiquidationStatus("completed")).toBe(false);
    expect(isOpenLiquidationStatus("cancelled")).toBe(false);
  });

  it("allows discard on every open status", () => {
    expect(canDiscardLiquidation("in_progress")).toBe(true);
    expect(canDiscardLiquidation("waiting_on_payment")).toBe(true);
    expect(canDiscardLiquidation("in_review")).toBe(true);
    expect(canDiscardLiquidation("completed")).toBe(false);
    expect(canDiscardLiquidation("cancelled")).toBe(false);
  });

  it("auto-cancels only empty in_progress drafting orders", () => {
    expect(shouldAutoCancelEmptyDrafting("in_progress", 0)).toBe(true);
    expect(shouldAutoCancelEmptyDrafting("in_progress", 1)).toBe(false);
    expect(shouldAutoCancelEmptyDrafting("waiting_on_payment", 0)).toBe(false);
    expect(shouldAutoCancelEmptyDrafting("in_review", 0)).toBe(false);
    expect(shouldAutoCancelEmptyDrafting("completed", 0)).toBe(false);
    expect(shouldAutoCancelEmptyDrafting("cancelled", 0)).toBe(false);
  });
});
