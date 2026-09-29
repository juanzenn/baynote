"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { QuotePdfModel } from "@/lib/calculations/quote-pdf";
import { copy } from "@/lib/copy";
import { buildQuotePdf, quotePdfFile } from "@/lib/pdf/quote-pdf";

function pdfLabels() {
  return {
    documentTitle: copy.quotePdf.documentTitle,
    customer: copy.quotePdf.customer,
    vehicle: copy.quotePdf.vehicle,
    date: copy.maintenance.date,
    km: copy.maintenance.km,
    description: copy.maintenance.description,
    ownerNotes: copy.maintenance.ownerNotes,
    parts: copy.clientQuote.parts,
    labor: copy.clientQuote.labor,
    partsEmpty: copy.clientQuote.partsEmpty,
    laborEmpty: copy.clientQuote.laborEmpty,
    quantity: copy.clientQuote.quantity,
    itemCost: copy.clientQuote.itemCost,
    duration: copy.clientQuote.duration,
    minutes: copy.clientQuote.minutes,
    partsSubtotal: copy.clientQuote.partsSubtotal,
    laborSubtotal: copy.clientQuote.laborSubtotal,
    total: copy.clientQuote.total,
  };
}

async function generateQuoteFile(model: QuotePdfModel) {
  const blob = await buildQuotePdf(model, pdfLabels());
  return quotePdfFile(blob, model);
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

export function QuotePdfActions({
  model,
  className,
}: {
  model: QuotePdfModel;
  className?: string;
}) {
  const [busy, setBusy] = useState<"download" | "share" | null>(null);

  async function onDownload() {
    setBusy("download");
    try {
      const file = await generateQuoteFile(model);
      triggerDownload(file);
    } catch {
      toast.error(copy.quotePdf.error);
    } finally {
      setBusy(null);
    }
  }

  async function onShare() {
    setBusy("share");
    try {
      const file = await generateQuoteFile(model);
      const payload = {
        files: [file],
        title: copy.quotePdf.documentTitle,
      };
      if (
        typeof navigator.share !== "function" ||
        typeof navigator.canShare !== "function" ||
        !navigator.canShare(payload)
      ) {
        toast.error(copy.quotePdf.shareUnavailable);
        return;
      }
      await navigator.share(payload);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      toast.error(copy.quotePdf.error);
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
        {busy === "download" ? copy.common.loading : copy.quotePdf.download}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="h-10"
        disabled={busy !== null}
        onClick={() => void onShare()}
      >
        {busy === "share" ? copy.common.loading : copy.quotePdf.share}
      </Button>
    </div>
  );
}
