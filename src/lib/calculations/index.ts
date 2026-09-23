export { partLineCents } from "@/lib/calculations/parts";
export { laborLineCents } from "@/lib/calculations/labor";
export {
  parseQuantityMillis,
  formatQuantityFromMillis,
  quantityStringToMillis,
} from "@/lib/calculations/quantity";
export {
  recordCostSummary,
  formatRecordMoneyDisplay,
} from "@/lib/calculations/summary";
export type {
  RecordCostSummary,
  PartLineInput,
  LaborLineInput,
} from "@/lib/calculations/summary";
export {
  buildClientQuote,
} from "@/lib/calculations/client-quote";
export type {
  ClientQuote,
  ClientPartLine,
  ClientLaborLine,
  ClientPartLineInput,
  ClientLaborLineInput,
} from "@/lib/calculations/client-quote";
export { partSublineCents } from "@/lib/calculations/part-sublines";
export type { PartSublineCents } from "@/lib/calculations/part-sublines";
export {
  resolveUpcomingService,
  pickUpcomingSource,
  addDaysIso,
} from "@/lib/calculations/upcoming";
export type {
  UpcomingSource,
  UpcomingResult,
} from "@/lib/calculations/upcoming";

import { partLineCents } from "@/lib/calculations/parts";
import { laborLineCents } from "@/lib/calculations/labor";
import type {
  LaborLineInput,
  PartLineInput,
} from "@/lib/calculations/summary";

export function sumPartLinesCents(lines: PartLineInput[]): number {
  return lines.reduce(
    (sum, line) =>
      sum +
      partLineCents(
        line.quantity,
        line.unitCostCents,
        line.markupBps,
        line.deliveryCostCents ?? 0,
      ),
    0,
  );
}

export function sumLaborLinesCents(lines: LaborLineInput[]): number {
  return lines.reduce(
    (sum, line) =>
      sum + laborLineCents(line.durationMinutes, line.hourlyRateCents),
    0,
  );
}
