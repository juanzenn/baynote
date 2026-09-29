import { afterEach, describe, expect, it, vi } from "vitest";

import { shareLiquidationReceipt } from "@/components/liquidation-receipt-actions";

describe("shareLiquidationReceipt", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shares the PDF file when canShare accepts files", async () => {
    const file = new File(["pdf"], "recibo.pdf", { type: "application/pdf" });
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", {
      canShare: (data: ShareData) => Boolean(data.files?.length),
      share,
    });

    await expect(
      shareLiquidationReceipt({
        file,
        shareUrl: "https://example.com/t/l/token",
        title: "Recibo de pago",
      }),
    ).resolves.toBe("files");

    expect(share).toHaveBeenCalledWith({
      files: [file],
      title: "Recibo de pago",
      text: "Recibo de pago",
    });
  });

  it("falls back to URL share when file share is unsupported", async () => {
    const file = new File(["pdf"], "recibo.pdf", { type: "application/pdf" });
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", {
      canShare: () => false,
      share,
    });

    await expect(
      shareLiquidationReceipt({
        file,
        shareUrl: "https://example.com/t/l/token",
        title: "Recibo de pago",
      }),
    ).resolves.toBe("url");

    expect(share).toHaveBeenCalledWith({
      title: "Recibo de pago",
      text: "Recibo de pago",
      url: "https://example.com/t/l/token",
    });
  });

  it("falls back to URL share when file share throws a non-abort error", async () => {
    const file = new File(["pdf"], "recibo.pdf", { type: "application/pdf" });
    const share = vi
      .fn()
      .mockRejectedValueOnce(new Error("not allowed"))
      .mockResolvedValueOnce(undefined);
    vi.stubGlobal("navigator", {
      canShare: () => true,
      share,
    });

    await expect(
      shareLiquidationReceipt({
        file,
        shareUrl: "https://example.com/t/l/token",
        title: "Recibo de pago",
      }),
    ).resolves.toBe("url");

    expect(share).toHaveBeenCalledTimes(2);
  });

  it("rejects when Web Share is missing", async () => {
    const file = new File(["pdf"], "recibo.pdf", { type: "application/pdf" });
    vi.stubGlobal("navigator", {});

    await expect(
      shareLiquidationReceipt({
        file,
        shareUrl: "https://example.com/t/l/token",
        title: "Recibo de pago",
      }),
    ).rejects.toThrow("share_unavailable");
  });
});
