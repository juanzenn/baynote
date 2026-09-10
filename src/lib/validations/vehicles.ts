import { z } from "zod";

import { copy } from "@/lib/copy";

const optionalText = z.preprocess(
  (value) => (value == null ? "" : value),
  z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value)),
);

export const fuelTypeValues = [
  "gasoline",
  "diesel",
  "hybrid",
  "electric",
  "other",
] as const;

export const transmissionValues = ["manual", "automatic", "other"] as const;

const maxVehicleYear = () => new Date().getFullYear() + 1;

export const vehicleFormSchema = z.object({
  make: z
    .string()
    .trim()
    .min(1, copy.vehicles.errors.make)
    .max(80, copy.vehicles.errors.make),
  model: z
    .string()
    .trim()
    .min(1, copy.vehicles.errors.model)
    .max(80, copy.vehicles.errors.model),
  year: z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : value),
    z.coerce
      .number({ invalid_type_error: copy.vehicles.errors.year })
      .int(copy.vehicles.errors.year)
      .min(1950, copy.vehicles.errors.year)
      .max(maxVehicleYear(), copy.vehicles.errors.year),
  ),
  currentKm: z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : value),
    z.coerce
      .number({ invalid_type_error: copy.vehicles.errors.currentKm })
      .int(copy.vehicles.errors.currentKm)
      .min(0, copy.vehicles.errors.currentKm),
  ),
  registration: optionalText,
  vin: optionalText,
  color: optionalText,
  fuelType: z.preprocess(
    (value) => (value === "" || value === "none" ? null : value),
    z.enum(fuelTypeValues).nullable(),
  ),
  transmission: z.preprocess(
    (value) => (value === "" || value === "none" ? null : value),
    z.enum(transmissionValues).nullable(),
  ),
  nickname: optionalText,
  notes: optionalText,
});

export type VehicleFormValues = z.input<typeof vehicleFormSchema>;
export type VehicleFormParsed = z.output<typeof vehicleFormSchema>;

export function vehicleToColumns(values: VehicleFormParsed) {
  return {
    make: values.make,
    model: values.model,
    year: values.year,
    current_km: values.currentKm,
    registration: values.registration,
    vin: values.vin,
    color: values.color,
    fuel_type: values.fuelType,
    transmission: values.transmission,
    nickname: values.nickname,
    notes: values.notes,
  };
}
