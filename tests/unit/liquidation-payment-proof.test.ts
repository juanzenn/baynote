import { describe, expect, it } from "vitest";

import {
  isLiquidationPaymentProofPath,
  liquidationPaymentProofPath,
} from "@/lib/supabase/storage";

describe("liquidation payment proof paths", () => {
  const workshopId = "11111111-1111-4111-8111-111111111111";
  const liquidationId = "22222222-2222-4222-8222-222222222222";
  const fileName = "33333333-3333-4333-8333-333333333333.jpg";

  it("builds the workshop-scoped payment-proof object key", () => {
    expect(
      liquidationPaymentProofPath(workshopId, liquidationId, fileName),
    ).toBe(
      `${workshopId}/liquidations/${liquidationId}/payment-proof/${fileName}`,
    );
  });

  it("accepts only jpg uuids under the matching workshop and liquidación", () => {
    const path = liquidationPaymentProofPath(
      workshopId,
      liquidationId,
      fileName,
    );
    expect(isLiquidationPaymentProofPath(path, workshopId, liquidationId)).toBe(
      true,
    );
    expect(
      isLiquidationPaymentProofPath(path, workshopId, "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"),
    ).toBe(false);
    expect(
      isLiquidationPaymentProofPath(
        `${workshopId}/liquidations/${liquidationId}/payment-proof/shot.png`,
        workshopId,
        liquidationId,
      ),
    ).toBe(false);
  });
});
