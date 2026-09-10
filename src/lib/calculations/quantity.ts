/**
 * Quantity is stored as Postgres numeric(12,3). Money math uses
 * milli-units (quantity × 1000) so we never multiply floats.
 */

const MAX_QTY_MILLIS = 999_999_999_999; // 12 digits before the milli scale

/** Parse a UI quantity string into milli-units (×1000). Returns null if invalid. */
export function parseQuantityMillis(raw: string): number | null {
  const trimmed = raw.trim().replace(",", ".");
  if (trimmed === "") {
    return null;
  }
  if (!/^\d+(\.\d{1,3})?$/.test(trimmed)) {
    return null;
  }

  const [wholePart, fractionPart = ""] = trimmed.split(".");
  if (wholePart.length > 9) {
    return null;
  }

  const whole = Number.parseInt(wholePart, 10);
  const fraction = Number.parseInt((fractionPart + "000").slice(0, 3), 10);
  const millis = whole * 1000 + fraction;
  if (!Number.isSafeInteger(millis) || millis <= 0 || millis > MAX_QTY_MILLIS) {
    return null;
  }
  return millis;
}

/** Format milli-units back to a decimal string (trim trailing zeros). */
export function formatQuantityFromMillis(millis: number): string {
  const whole = Math.trunc(millis / 1000);
  const fraction = millis % 1000;
  if (fraction === 0) {
    return String(whole);
  }
  const frac = fraction.toString().padStart(3, "0").replace(/0+$/, "");
  return `${whole}.${frac}`;
}

/** Convert a DB numeric string (e.g. "1.500") to milli-units. */
export function quantityStringToMillis(value: string): number {
  const millis = parseQuantityMillis(value);
  if (millis === null) {
    throw new Error(`Invalid quantity: ${value}`);
  }
  return millis;
}
