import { describe, expect, it } from "vitest";

import {
  buildJobLineLocks,
  lockStatusFromUnit,
} from "@/lib/job-line-lock-status";

describe("lockStatusFromUnit", () => {
  it("locks liquidated as paid", () => {
    expect(
      lockStatusFromUnit({ status: "liquidated", liquidationStatus: "completed" }),
    ).toBe("paid");
  });

  it("locks attached waiting / in_review", () => {
    expect(
      lockStatusFromUnit({
        status: "attached",
        liquidationStatus: "waiting_on_payment",
      }),
    ).toBe("waiting_on_payment");
    expect(
      lockStatusFromUnit({
        status: "attached",
        liquidationStatus: "in_review",
      }),
    ).toBe("waiting_on_payment");
  });

  it("does not lock free or drafting-attached", () => {
    expect(
      lockStatusFromUnit({ status: "free", liquidationStatus: null }),
    ).toBeNull();
    expect(
      lockStatusFromUnit({
        status: "attached",
        liquidationStatus: "in_progress",
      }),
    ).toBeNull();
  });
});

describe("buildJobLineLocks", () => {
  it("prefers paid over waiting when mixed on one part", () => {
    const locks = buildJobLineLocks([
      {
        part_id: "p1",
        labor_entry_id: null,
        status: "attached",
        liquidations: { status: "waiting_on_payment" },
      },
      {
        part_id: "p1",
        labor_entry_id: null,
        status: "liquidated",
        liquidations: { status: "completed" },
      },
    ]);
    expect(locks.parts.p1).toBe("paid");
  });

  it("maps labor waiting locks", () => {
    const locks = buildJobLineLocks([
      {
        part_id: null,
        labor_entry_id: "l1",
        status: "attached",
        liquidations: { status: "in_review" },
      },
    ]);
    expect(locks.labor.l1).toBe("waiting_on_payment");
    expect(locks.parts).toEqual({});
  });
});
