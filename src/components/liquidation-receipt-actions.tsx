"use client";

import { useState } from "react";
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

export function LiquidationReceiptActions({
  model,
  className,
}: {
  model: LiquidationReceiptModel;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);

  async function onDownload() {
    setBusy(true);
    try {
      const file = await generateReceiptFile(model);
      triggerDownload(file);
    } catch {
      toast.error(copy.liquidations.receipt.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={className ?? "flex flex-wrap gap-2"}>
      <Button
        type="button"
        className="h-10"
        disabled={busy}
        onClick={() => void onDownload()}
      >
        {busy ? copy.common.loading : copy.liquidations.receipt.download}
      </Button>
    </div>
  );
}
