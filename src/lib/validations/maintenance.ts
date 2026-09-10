import { z } from "zod";

import { copy } from "@/lib/copy";

const optionalText = z.preprocess(
  (value) => (value == null ? "" : value),
  z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value)),
);

export const recordStatusValues = [
  "draft",
  "in_progress",
  "completed",
  "cancelled",
] as const;

/** Accept DD/MM/YYYY or YYYY-MM-DD; store as YYYY-MM-DD. */
function parseUiDate(value: unknown): string | null {
  if (value == null || value === "") {
    return null;
  }
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (iso) {
    return `${iso[1]}-${iso[2]}-${iso[3]}`;
  }
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (!dmy) {
    return null;
  }
  const day = Number(dmy[1]);
  const month = Number(dmy[2]);
  const year = Number(dmy[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year.toString().padStart(4, "0")}-${month
    .toString()
    .padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
}

const dateField = (message: string) =>
  z.preprocess(
    (value) => {
      if (value instanceof Date && !Number.isNaN(value.getTime())) {
        const y = value.getFullYear();
        const m = String(value.getMonth() + 1).padStart(2, "0");
        const d = String(value.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
      }
      return value;
    },
    z
      .string({ required_error: message })
      .trim()
      .min(1, message)
      .transform((value, ctx) => {
        const parsed = parseUiDate(value);
        if (!parsed) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message });
          return z.NEVER;
        }
        return parsed;
      }),
  );

const optionalDateField = z.preprocess(
  (value) => {
    if (value == null || value === "") {
      return null;
    }
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      const y = value.getFullYear();
      const m = String(value.getMonth() + 1).padStart(2, "0");
      const d = String(value.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
    return value;
  },
  z
    .union([z.string(), z.null()])
    .transform((value, ctx) => {
      if (value == null || value === "") {
        return null;
      }
      const parsed = parseUiDate(value);
      if (!parsed) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: copy.maintenance.errors.date,
        });
        return z.NEVER;
      }
      return parsed;
    }),
);

export const maintenanceFormSchema = z.object({
  vehicleId: z.string().uuid(copy.maintenance.errors.vehicle),
  title: z
    .string()
    .trim()
    .min(1, copy.maintenance.errors.title)
    .max(160, copy.maintenance.errors.title),
  description: z
    .string()
    .trim()
    .min(1, copy.maintenance.errors.description)
    .max(5000, copy.maintenance.errors.description),
  date: dateField(copy.maintenance.errors.date),
  km: z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : value),
    z.coerce
      .number({ invalid_type_error: copy.maintenance.errors.km })
      .int(copy.maintenance.errors.km)
      .min(0, copy.maintenance.errors.km),
  ),
  status: z.enum(recordStatusValues).default("draft"),
  ownerNotes: optionalText,
  internalNotes: optionalText,
  nextServiceDate: optionalDateField,
  nextServiceKm: z.preprocess(
    (value) => {
      if (value == null || value === "") {
        return null;
      }
      return typeof value === "string" ? value.trim() : value;
    },
    z.union([
      z.null(),
      z.coerce
        .number({ invalid_type_error: copy.maintenance.errors.nextServiceKm })
        .int(copy.maintenance.errors.nextServiceKm)
        .min(0, copy.maintenance.errors.nextServiceKm),
    ]),
  ),
});

export type MaintenanceFormValues = z.input<typeof maintenanceFormSchema>;
export type MaintenanceFormParsed = z.output<typeof maintenanceFormSchema>;

export function maintenanceToColumns(values: MaintenanceFormParsed) {
  return {
    vehicle_id: values.vehicleId,
    title: values.title,
    description: values.description,
    date: values.date,
    km: values.km,
    status: values.status,
    owner_notes: values.ownerNotes,
    internal_notes: values.internalNotes,
    next_service_date: values.nextServiceDate,
    next_service_km: values.nextServiceKm,
  };
}

export function formatDateDisplay(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) {
    return isoDate;
  }
  return `${match[3]}/${match[2]}/${match[1]}`;
}
