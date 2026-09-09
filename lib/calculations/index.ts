import { partLineCents } from "@/lib/calculations/parts";

export { partLineCents } from "@/lib/calculations/parts";
export {
  parseQuantityMillis,
  formatQuantityFromMillis,
  quantityStringToMillis,
} from "@/lib/calculations/quantity";

export type PartLineInput = {
  quantity: string;
  unitCostCents: number;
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
