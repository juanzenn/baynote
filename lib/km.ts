/**
 * Completing a job updates vehicle km only when the job km is not lower.
 * Shared by maintenance save (M2) and unit tests (M3 issue 023).
 */
export function shouldUpdateVehicleKm(
  recordKm: number,
  vehicleCurrentKm: number,
): boolean {
  return recordKm >= vehicleCurrentKm;
}
