import type { LiquidationReceiptModel } from "@/lib/calculations/liquidation-receipt";
import { liquidationReceiptFilename } from "@/lib/calculations/liquidation-receipt";
import { centsToDollarString } from "@/lib/money";

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

type TextMeasurer = {
  getTextWidth: (text: string) => number;
};

function wrapText(
  doc: TextMeasurer,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [""];
  }

  const lines: string[] = [];
  let current = words[0]!;

  for (const word of words.slice(1)) {
    const candidate = `${current} ${word}`;
    if (doc.getTextWidth(candidate) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  lines.push(current);
  return lines;
}

export type LiquidationReceiptPdfLabels = {
  documentTitle: string;
  customer: string;
  date: string;
  method: string;
  reference: string;
  total: string;
};

/** Build a liquidation receipt PDF as a Blob (browser / client). */
export async function buildLiquidationReceiptPdf(
  model: LiquidationReceiptModel,
  labels: LiquidationReceiptPdfLabels,
): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 48;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (needed: number) => {
    const pageHeight = doc.internal.pageSize.getHeight();
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(model.workshopName, margin, y);
  y += 22;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(80);
  doc.text(labels.documentTitle, margin, y);
  y += 20;
  doc.setTextColor(0);

  doc.setFontSize(10);
  const meta: string[] = [`${labels.customer}: ${model.customerName}`];
  if (model.issuedAtLabel) {
    meta.push(`${labels.date}: ${model.issuedAtLabel}`);
  }
  if (model.paymentMethodLabel) {
    meta.push(`${labels.method}: ${model.paymentMethodLabel}`);
  }
  if (model.paymentReference) {
    meta.push(`${labels.reference}: ${model.paymentReference}`);
  }

  for (const line of meta) {
    ensureSpace(16);
    for (const wrapped of wrapText(doc, line, contentWidth)) {
      doc.text(wrapped, margin, y);
      y += 14;
    }
  }

  y += 10;
  doc.setDrawColor(200);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  for (const job of model.jobs) {
    ensureSpace(36);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(job.jobTitle, margin, y);
    doc.text(formatUsd(job.totalCents), pageWidth - margin, y, {
      align: "right",
    });
    y += 16;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    for (const line of job.lines) {
      ensureSpace(16);
      const labelWidth = contentWidth - 72;
      const wrapped = wrapText(doc, line.label, labelWidth);
      wrapped.forEach((row, index) => {
        doc.text(row, margin, y);
        if (index === 0) {
          doc.text(formatUsd(line.amountCents), pageWidth - margin, y, {
            align: "right",
          });
        }
        y += 14;
      });
    }
    y += 10;
  }

  ensureSpace(28);
  doc.setDrawColor(200);
  doc.line(margin, y, pageWidth - margin, y);
  y += 20;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(labels.total, margin, y);
  doc.text(formatUsd(model.totalCents), pageWidth - margin, y, {
    align: "right",
  });

  return doc.output("blob");
}

export function liquidationReceiptFile(
  blob: Blob,
  model: LiquidationReceiptModel,
): File {
  return new File([blob], liquidationReceiptFilename(model), {
    type: "application/pdf",
  });
}
