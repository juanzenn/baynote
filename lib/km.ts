/**
 * Completing a job updates vehicle km only when the job km is not lower.
 * Shared by maintenance save and unit tests (issue 023 / #24).
 *
 * Rules:
 * - Only when status is `completed` (create or update of an already-completed record).
 * - If record km ≥ vehicle current_km → update vehicle km (no-op write when equal).
 * - If record km < vehicle current_km → keep vehicle km; surface a Spanish warning.
 * - Draft / in_progress / cancelled saves must not move vehicle km.
 */
export function shouldUpdateVehicleKm(
  recordKm: number,
  vehicleCurrentKm: number,
): boolean {
  return recordKm >= vehicleCurrentKm;
}

export type VehicleKmDecision = "bump" | "warn" | "noop";

/** Pure decision table for job-completion km updates. */
export function decideVehicleKmUpdate(opts: {
  status: string;
  recordKm: number;
  vehicleCurrentKm: number;
}): VehicleKmDecision {
  if (opts.status !== "completed") {
    return "noop";
  }
  if (!shouldUpdateVehicleKm(opts.recordKm, opts.vehicleCurrentKm)) {
    return "warn";
  }
  if (opts.recordKm === opts.vehicleCurrentKm) {
    return "noop";
  }
  return "bump";
}
