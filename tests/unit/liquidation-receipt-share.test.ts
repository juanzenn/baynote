import { afterEach, describe, expect, it, vi } from "vitest";

import {
  resolveReceiptSharePayload,
  toAbsoluteShareUrl,
} from "@/lib/liquidation-receipt-share";

describe("toAbsoluteShareUrl", () => {
  it("keeps absolute URLs and resolves paths against origin", () => {
    expect(
      toAbsoluteShareUrl("https://app.example/t/l/abc", "https://ignored"),
    ).toBe("https://app.example/t/l/abc");
    expect(toAbsoluteShareUrl("/t/l/abc", "https://app.example")).toBe(
      "https://app.example/t/l/abc",
    );
  });
});

describe("resolveReceiptSharePayload", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("prefers PDF file share when canShare accepts files", () => {
    const file = new File(["pdf"], "recibo.pdf", { type: "application/pdf" });
    vi.stubGlobal("navigator", {
      canShare: (data: ShareData) => Boolean(data.files?.length),
    });

    expect(
      resolveReceiptSharePayload({
        file,
        shareUrl: "https://example.com/t/l/token",
        title: "Recibo de pago",
        hasShare: true,
      }),
    ).toEqual({
      kind: "files",
      data: {
        files: [file],
        title: "Recibo de pago",
        text: "Recibo de pago",
      },
    });
  });

  it("uses URL share when file share is unsupported", () => {
    const file = new File(["pdf"], "recibo.pdf", { type: "application/pdf" });
    vi.stubGlobal("navigator", {
      canShare: (data: ShareData) => !data.files?.length,
    });

    expect(
      resolveReceiptSharePayload({
        file,
        shareUrl: "https://example.com/t/l/token",
        title: "Recibo de pago",
        hasShare: true,
      }),
    ).toEqual({
      kind: "url",
      data: {
        title: "Recibo de pago",
        text: "Recibo de pago",
        url: "https://example.com/t/l/token",
      },
    });
  });

  it("does not attempt file share when canShare is missing", () => {
    const file = new File(["pdf"], "recibo.pdf", { type: "application/pdf" });
    vi.stubGlobal("navigator", {});

    expect(
      resolveReceiptSharePayload({
        file,
        shareUrl: "https://example.com/t/l/token",
        title: "Recibo de pago",
        hasShare: true,
      }),
    ).toMatchObject({ kind: "url" });
  });

  it("falls back to clipboard when Web Share is unavailable", () => {
    vi.stubGlobal("navigator", {});

    expect(
      resolveReceiptSharePayload({
        file: null,
        shareUrl: "https://example.com/t/l/token",
        title: "Recibo de pago",
        hasShare: false,
      }),
    ).toEqual({
      kind: "clipboard",
      url: "https://example.com/t/l/token",
    });
  });

  it("shares URL immediately when the PDF is not ready yet", () => {
    vi.stubGlobal("navigator", {
      canShare: () => true,
    });

    expect(
      resolveReceiptSharePayload({
        file: null,
        shareUrl: "https://example.com/t/l/token",
        title: "Recibo de pago",
        hasShare: true,
      }),
    ).toMatchObject({ kind: "url" });
  });
});
