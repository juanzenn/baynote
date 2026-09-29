"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { LiquidationReceiptModel } from "@/lib/calculations/liquidation-receipt";
import { copy } from "@/lib/copy";
import {
  resolveReceiptSharePayload,
  toAbsoluteShareUrl,
} from "@/lib/liquidation-receipt-share";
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

async function copyShareUrl(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    toast.success(copy.liquidations.receipt.linkCopied);
  } catch {
    toast.error(copy.liquidations.copyFailed);
  }
}

export function LiquidationReceiptActions({
  model,
  shareUrl,
  className,
}: {
  model: LiquidationReceiptModel;
  /** Public liquidación path or absolute URL for Web Share / clipboard. */
  shareUrl: string;
  className?: string;
}) {
  const [busy, setBusy] = useState<"download" | null>(null);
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

  useEffect(() => {
    let cancelled = false;
    cachedFileRef.current = null;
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

  /**
   * Critical: call navigator.share in the same synchronous turn as the click.
   * Any await before share() drops user activation on iOS/Android and the sheet never opens.
   */
  function onShare() {
    const title = copy.liquidations.receipt.documentTitle;
    const absoluteUrl = toAbsoluteShareUrl(
      shareUrl,
      window.location.origin,
    );
    const plan = resolveReceiptSharePayload({
      file: cachedFileRef.current,
      shareUrl: absoluteUrl,
      title,
      hasShare: typeof navigator.share === "function",
    });

    if (plan.kind === "files" || plan.kind === "url") {
      void navigator.share(plan.data).catch((error: unknown) => {
        if (isAbortError(error)) {
          return;
        }
        // Activation is usually gone here — clipboard, not another share().
        if (absoluteUrl) {
          void copyShareUrl(absoluteUrl);
          return;
        }
        toast.error(copy.liquidations.receipt.shareUnavailable);
      });
      return;
    }

    if (plan.kind === "clipboard") {
      void copyShareUrl(plan.url);
      return;
    }

    toast.error(copy.liquidations.receipt.shareUnavailable);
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
        onClick={onShare}
      >
        {copy.liquidations.receipt.share}
      </Button>
    </div>
  );
}
