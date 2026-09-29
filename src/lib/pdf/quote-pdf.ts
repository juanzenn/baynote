import type { QuotePdfModel } from "@/lib/calculations/quote-pdf";
import { quotePdfFilename } from "@/lib/calculations/quote-pdf";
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

export type QuotePdfLabels = {
  documentTitle: string;
  customer: string;
  vehicle: string;
  date: string;
  km: string;
  description: string;
  ownerNotes: string;
  parts: string;
  labor: string;
  partsEmpty: string;
  laborEmpty: string;
  quantity: string;
  itemCost: string;
  duration: string;
  minutes: string;
  partsSubtotal: string;
  laborSubtotal: string;
  total: string;
};

/** Build a customer-facing quote PDF as a Blob (browser / client). */
export async function buildQuotePdf(
  model: QuotePdfModel,
  labels: QuotePdfLabels,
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

  const writeWrapped = (text: string, opts?: { bold?: boolean; size?: number }) => {
    doc.setFont("helvetica", opts?.bold ? "bold" : "normal");
    doc.setFontSize(opts?.size ?? 10);
    for (const row of wrapText(doc, text, contentWidth)) {
      ensureSpace(16);
      doc.text(row, margin, y);
      y += 14;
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

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  for (const row of wrapText(doc, model.jobTitle, contentWidth)) {
    ensureSpace(18);
    doc.text(row, margin, y);
    y += 16;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  if (model.vehicleLabel) {
    writeWrapped(`${labels.vehicle}: ${model.vehicleLabel}`);
  }
  if (model.customerName) {
    writeWrapped(`${labels.customer}: ${model.customerName}`);
  }
  writeWrapped(`${labels.date}: ${model.dateLabel}`);
  writeWrapped(`${labels.km}: ${model.kmLabel}`);

  y += 6;
  writeWrapped(labels.description, { bold: true, size: 10 });
  writeWrapped(model.description || "—");

  if (model.ownerNotes) {
    y += 6;
    writeWrapped(labels.ownerNotes, { bold: true, size: 10 });
    writeWrapped(model.ownerNotes);
  }

  y += 10;
  doc.setDrawColor(200);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  ensureSpace(20);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(labels.parts, margin, y);
  y += 16;

  if (model.parts.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    writeWrapped(labels.partsEmpty);
  } else {
    for (const part of model.parts) {
      ensureSpace(32);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      const labelWidth = contentWidth - 72;
      const wrapped = wrapText(doc, part.name, labelWidth);
      wrapped.forEach((row, index) => {
        doc.text(row, margin, y);
        if (index === 0) {
          doc.text(formatUsd(part.lineTotalCents), pageWidth - margin, y, {
            align: "right",
          });
        }
        y += 14;
      });
      doc.setFont("helvetica", "normal");
      doc.setTextColor(80);
      writeWrapped(
        `${labels.quantity}: ${part.quantity} · ${labels.itemCost}: ${formatUsd(part.itemCostCents)}`,
      );
      doc.setTextColor(0);
      y += 4;
    }
  }

  y += 8;
  ensureSpace(20);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(labels.labor, margin, y);
  y += 16;

  if (model.labor.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    writeWrapped(labels.laborEmpty);
  } else {
    for (const entry of model.labor) {
      ensureSpace(32);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      const labelWidth = contentWidth - 72;
      const wrapped = wrapText(doc, entry.description, labelWidth);
      wrapped.forEach((row, index) => {
        doc.text(row, margin, y);
        if (index === 0) {
          doc.text(formatUsd(entry.lineTotalCents), pageWidth - margin, y, {
            align: "right",
          });
        }
        y += 14;
      });
      doc.setFont("helvetica", "normal");
      doc.setTextColor(80);
      writeWrapped(
        `${labels.duration}: ${entry.durationMinutes} ${labels.minutes}`,
      );
      doc.setTextColor(0);
      y += 4;
    }
  }

  y += 8;
  ensureSpace(56);
  doc.setDrawColor(200);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  const totals: Array<{ label: string; cents: number; bold?: boolean }> = [
    { label: labels.partsSubtotal, cents: model.partsSubtotalCents },
    { label: labels.laborSubtotal, cents: model.laborSubtotalCents },
    { label: labels.total, cents: model.totalCents, bold: true },
  ];

  for (const row of totals) {
    ensureSpace(18);
    doc.setFont("helvetica", row.bold ? "bold" : "normal");
    doc.setFontSize(row.bold ? 12 : 10);
    doc.text(row.label, margin, y);
    doc.text(formatUsd(row.cents), pageWidth - margin, y, { align: "right" });
    y += 16;
  }

  return doc.output("blob");
}

export function quotePdfFile(blob: Blob, model: QuotePdfModel): File {
  return new File([blob], quotePdfFilename(model), {
    type: "application/pdf",
  });
}
