const MAX_MINOR = 1_000_000_000;

function parseTwoDecimalMinor(raw: string): number | null {
  const trimmed = raw.trim().replace(",", ".");
  if (trimmed === "") {
    return null;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }

  const [wholePart, fractionPart = ""] = trimmed.split(".");
  if (wholePart.length > 10) {
    return null;
  }

  const whole = Number.parseInt(wholePart, 10);
  const fraction = Number.parseInt((fractionPart + "00").slice(0, 2), 10);
  const minor = whole * 100 + fraction;
  if (!Number.isSafeInteger(minor) || minor > MAX_MINOR) {
    return null;
  }
  return minor;
}

export function dollarsToCents(raw: string): number | null {
  return parseTwoDecimalMinor(raw);
}

export function percentToBps(raw: string): number | null {
  return parseTwoDecimalMinor(raw);
}

export function centsToDollarString(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const dollars = Math.trunc(abs / 100);
  const remainder = abs % 100;
  return `${sign}${dollars}.${remainder.toString().padStart(2, "0")}`;
}

export function bpsToPercentString(bps: number): string {
  return centsToDollarString(bps);
}

export function roundHalfUp(numerator: number, denominator: number): number {
  if (denominator === 0) {
    throw new Error("Division by zero");
  }
  if (numerator >= 0) {
    return Math.trunc((numerator + Math.trunc(denominator / 2)) / denominator);
  }
  return -Math.trunc((-numerator + Math.trunc(denominator / 2)) / denominator);
}
