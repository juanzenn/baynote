"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { LiquidationReceiptModel } from "@/lib/calculations/liquidation-receipt";
import { copy } from "@/lib/copy";
import {
  buildLiquidationReceiptPdf,
  liquidationReceiptFile,
} from "@/lib/pdf/liquidation-receipt-pdf";

function pdfLabels() {
  return {
    documentTitle: copy.liquidations.receipt.documentTitle,
    customer: copy.liquidations.customer,
    date: copy.liquidations.receipt.date,
    method: copy.liquidations.clientMethod,
    reference: copy.liquidations.clientReference,
    total: copy.liquidations.total,
  };
}

async function generateReceiptFile(model: LiquidationReceiptModel) {
  const blob = await buildLiquidationReceiptPdf(model, pdfLabels());
  return liquidationReceiptFile(blob, model);
}

function triggerDownload(file: File) {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

function canShareFiles(file: File) {
  if (typeof navigator.canShare !== "function") {
    return false;
  }
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/**
 * Prefer sharing the PDF file; fall back to URL share so the OS sheet still opens
 * when file share isn't supported (common on desktop) or after activation expires.
 */
export async function shareLiquidationReceipt(options: {
  file: File;
  shareUrl: string;
  title: string;
}): Promise<"files" | "url"> {
  if (typeof navigator.share !== "function") {
    throw new Error("share_unavailable");
  }

  const filePayload = {
    files: [options.file],
    title: options.title,
    text: options.title,
  };
  // Try file share when canShare says yes, or when canShare is missing (older Safari).
  const shouldTryFiles =
    typeof navigator.canShare !== "function" || canShareFiles(options.file);

  if (shouldTryFiles) {
    try {
      await navigator.share(filePayload);
      return "files";
    } catch (error) {
      if (isAbortError(error)) {
        throw error;
      }
      // Fall through to URL share (unsupported file type / lost user activation).
    }
  }

  if (!options.shareUrl) {
    throw new Error("share_unavailable");
  }

  await navigator.share({
    title: options.title,
    text: options.title,
    url: options.shareUrl,
  });
  return "url";
}

export function LiquidationReceiptActions({
  model,
  shareUrl,
  className,
}: {
  model: LiquidationReceiptModel;
  /** Absolute public liquidación URL for Web Share fallback. */
  shareUrl: string;
  className?: string;
}) {
  const [busy, setBusy] = useState<"download" | "share" | null>(null);
  const cachedFileRef = useRef<File | null>(null);
  const cacheKeyRef = useRef<string>("");
  const preparingRef = useRef<Promise<File> | null>(null);

  const cacheKey = [
    model.workshopName,
    model.customerName,
    model.issuedAtLabel ?? "",
    model.paymentMethodLabel ?? "",
    model.paymentReference ?? "",
    String(model.totalCents),
    model.jobs.map((job) => job.jobTitle).join("|"),
  ].join("::");

  async function ensureFile() {
    if (cachedFileRef.current && cacheKeyRef.current === cacheKey) {
      return cachedFileRef.current;
    }
    if (preparingRef.current && cacheKeyRef.current === cacheKey) {
      return preparingRef.current;
    }

    cacheKeyRef.current = cacheKey;
    const pending = generateReceiptFile(model).then((file) => {
      cachedFileRef.current = file;
      return file;
    });
    preparingRef.current = pending;
    try {
      return await pending;
    } finally {
      if (preparingRef.current === pending) {
        preparingRef.current = null;
      }
    }
  }

  // Prefetch so Compartir stays inside the user-activation window.
  useEffect(() => {
    let cancelled = false;
    void ensureFile().catch(() => {
      if (!cancelled) {
        cachedFileRef.current = null;
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh when receipt identity changes
  }, [cacheKey]);

  async function onDownload() {
    setBusy("download");
    try {
      const file = await ensureFile();
      triggerDownload(file);
    } catch {
      toast.error(copy.liquidations.receipt.error);
    } finally {
      setBusy(null);
    }
  }

  async function onShare() {
    setBusy("share");
    try {
      // Prefer cached file (prefetch). If still generating, wait briefly.
      const file = await ensureFile();
      await shareLiquidationReceipt({
        file,
        shareUrl,
        title: copy.liquidations.receipt.documentTitle,
      });
    } catch (error) {
      if (isAbortError(error)) {
        return;
      }
      if (error instanceof Error && error.message === "share_unavailable") {
        toast.error(copy.liquidations.receipt.shareUnavailable);
        return;
      }
      toast.error(copy.liquidations.receipt.error);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={className ?? "flex flex-wrap gap-2"}>
      <Button
        type="button"
        className="h-10"
        disabled={busy !== null}
        onClick={() => void onDownload()}
      >
        {busy === "download"
          ? copy.common.loading
          : copy.liquidations.receipt.download}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="h-10"
        disabled={busy !== null}
        onClick={() => void onShare()}
      >
        {busy === "share"
          ? copy.common.loading
          : copy.liquidations.receipt.share}
      </Button>
    </div>
  );
}
