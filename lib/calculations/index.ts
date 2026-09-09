import { partLineCents } from "@/lib/calculations/parts";
import { laborLineCents } from "@/lib/calculations/labor";

export { partLineCents } from "@/lib/calculations/parts";
export { laborLineCents } from "@/lib/calculations/labor";
export {
  parseQuantityMillis,
  formatQuantityFromMillis,
  quantityStringToMillis,
} from "@/lib/calculations/quantity";

export type PartLineInput = {
  quantity: string;
  unitCostCents: number;
};

export type LaborLineInput = {
  durationMinutes: number;
  hourlyRateCents: number;
};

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
