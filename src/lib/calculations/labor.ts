import { roundHalfUp } from "@/lib/money";

/**
 * Labor line total in cents.
 *
 * Spec: line_cents = round_half_up(duration_minutes × hourly_rate_cents / 60)
 */
export function laborLineCents(
  durationMinutes: number,
  hourlyRateCents: number,
): number {
  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes <= 0 ||
    !Number.isInteger(hourlyRateCents) ||
    hourlyRateCents < 0
  ) {
    throw new Error("Invalid labor line inputs");
  }

  return roundHalfUp(durationMinutes * hourlyRateCents, 60);
}
