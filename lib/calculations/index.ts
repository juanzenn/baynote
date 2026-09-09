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

export function sumPartLinesCents(
  lines: PartLineInput[],
  markupBps: number,
): number {
  return lines.reduce(
    (sum, line) =>
      sum + partLineCents(line.quantity, line.unitCostCents, markupBps),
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
