import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  pgEnum,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  authUid,
  authUsers,
  authenticatedRole,
} from "drizzle-orm/supabase";

/**
 * Keys written to auth.users.raw_user_meta_data on sign-up.
 * public.handle_new_user in db/extras.sql reads these to seed profiles when
 * there is no session yet (email confirmation).
 *
 * Drizzle 0.45 has no pgFunction/pgTrigger API — keep that SQL in db/extras.sql
 * (applied after every `npm run db:push`).
 */
export const signupProfileMetadataKeys = {
  workshopName: "workshop_name",
  partsMarkupBps: "parts_markup_bps",
  defaultLaborRateCents: "default_labor_rate_cents",
} as const;

export function toSignupUserMetadata(columns: {
  workshopName: string;
  partsMarkupBps: number;
  defaultLaborRateCents: number;
}) {
  return {
    [signupProfileMetadataKeys.workshopName]: columns.workshopName,
    [signupProfileMetadataKeys.partsMarkupBps]: columns.partsMarkupBps,
    [signupProfileMetadataKeys.defaultLaborRateCents]:
      columns.defaultLaborRateCents,
  };
}

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
};

export const entityStatus = pgEnum("entity_status", ["active", "archived"]);

export const recordStatus = pgEnum("record_status", [
  "draft",
  "in_progress",
  "completed",
  "cancelled",
]);

export const photoType = pgEnum("photo_type", [
  "before",
  "during",
  "after",
  "general",
]);

export const preferredContact = pgEnum("preferred_contact", [
  "phone",
  "email",
  "either",
]);

export const fuelType = pgEnum("fuel_type", [
  "gasoline",
  "diesel",
  "hybrid",
  "electric",
  "other",
]);

export const transmission = pgEnum("transmission", [
  "manual",
  "automatic",
  "other",
]);

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey(),
    workshopName: text("workshop_name"),
    partsMarkupBps: integer("parts_markup_bps").notNull().default(0),
    defaultLaborRateCents: integer("default_labor_rate_cents")
      .notNull()
      .default(0),
    ...timestamps,
  },
  (table) => [
    foreignKey({
      columns: [table.id],
      foreignColumns: [authUsers.id],
      name: "profiles_id_fkey",
    }).onDelete("cascade"),
    check("profiles_markup_non_negative", sql`${table.partsMarkupBps} >= 0`),
    check(
      "profiles_labor_non_negative",
      sql`${table.defaultLaborRateCents} >= 0`,
    ),
    pgPolicy("profiles_own", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: sql`${table.id} = ${authUid}`,
      withCheck: sql`${table.id} = ${authUid}`,
    }),
  ],
).enableRLS();

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone"),
    email: text("email"),
    address: text("address"),
    preferredContact: preferredContact("preferred_contact")
      .notNull()
      .default("either"),
    notes: text("notes"),
    status: entityStatus("status").notNull().default("active"),
    ...timestamps,
  },
  (table) => [
    index("customers_user_id_idx").on(table.userId),
    check(
      "customers_name_not_blank",
      sql`btrim(${table.name}) <> ''`,
    ),
    check(
      "customers_phone_or_email",
      sql`btrim(coalesce(${table.phone}, '')) <> '' or btrim(coalesce(${table.email}, '')) <> ''`,
    ),
    pgPolicy("customers_own", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: sql`${table.userId} = ${authUid}`,
      withCheck: sql`${table.userId} = ${authUid}`,
    }),
  ],
).enableRLS();

export const vehicles = pgTable(
  "vehicles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    make: text("make").notNull(),
    model: text("model").notNull(),
    year: integer("year").notNull(),
    currentKm: integer("current_km").notNull(),
    registration: text("registration"),
    vin: text("vin"),
    color: text("color"),
    fuelType: fuelType("fuel_type"),
    transmission: transmission("transmission"),
    nickname: text("nickname"),
    notes: text("notes"),
    coverImagePath: text("cover_image_path"),
    status: entityStatus("status").notNull().default("active"),
    archivedViaCustomer: boolean("archived_via_customer")
      .notNull()
      .default(false),
    ...timestamps,
  },
  (table) => [
    index("vehicles_user_id_idx").on(table.userId),
    index("vehicles_customer_id_idx").on(table.customerId),
    uniqueIndex("vehicles_registration_per_user")
      .on(table.userId, table.registration)
      .where(sql`${table.registration} is not null and btrim(${table.registration}) <> ''`),
    uniqueIndex("vehicles_vin_per_user")
      .on(table.userId, table.vin)
      .where(sql`${table.vin} is not null and btrim(${table.vin}) <> ''`),
    check("vehicles_year_range", sql`${table.year} >= 1950 and ${table.year} <= 2100`),
    check("vehicles_km_non_negative", sql`${table.currentKm} >= 0`),
    check("vehicles_make_not_blank", sql`btrim(${table.make}) <> ''`),
    check("vehicles_model_not_blank", sql`btrim(${table.model}) <> ''`),
    pgPolicy("vehicles_own", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: sql`${table.userId} = ${authUid}`,
      withCheck: sql`${table.userId} = ${authUid}`,
    }),
  ],
).enableRLS();

export const maintenanceRecords = pgTable(
  "maintenance_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    vehicleId: uuid("vehicle_id")
      .notNull()
      .references(() => vehicles.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    date: date("date").notNull(),
    km: integer("km").notNull(),
    status: recordStatus("status").notNull().default("draft"),
    ownerNotes: text("owner_notes"),
    internalNotes: text("internal_notes"),
    nextServiceDate: date("next_service_date"),
    nextServiceKm: integer("next_service_km"),
    /**
     * Opaque public share token. Knowing the UUID is the access gate for the
     * unprivileged client job view (`/t/[token]`); never treat as secret beyond
     * link unguessability.
     */
    shareToken: uuid("share_token").notNull().defaultRandom(),
    ...timestamps,
  },
  (table) => [
    index("maintenance_records_user_id_idx").on(table.userId),
    index("maintenance_records_vehicle_id_idx").on(table.vehicleId),
    uniqueIndex("maintenance_records_share_token_uidx").on(table.shareToken),
    check("maintenance_title_not_blank", sql`btrim(${table.title}) <> ''`),
    check(
      "maintenance_description_not_blank",
      sql`btrim(${table.description}) <> ''`,
    ),
    check("maintenance_km_non_negative", sql`${table.km} >= 0`),
    check(
      "maintenance_next_service_km_non_negative",
      sql`${table.nextServiceKm} is null or ${table.nextServiceKm} >= 0`,
    ),
    pgPolicy("maintenance_records_own", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: sql`${table.userId} = ${authUid}`,
      withCheck: sql`${table.userId} = ${authUid}`,
    }),
  ],
).enableRLS();

export const parts = pgTable(
  "parts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    maintenanceRecordId: uuid("maintenance_record_id")
      .notNull()
      .references(() => maintenanceRecords.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    partNumber: text("part_number"),
    brand: text("brand"),
    quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
    unitCostCents: integer("unit_cost_cents").notNull(),
    /** Per-line workshop markup in basis points; seeded from profile on create. */
    markupBps: integer("markup_bps").notNull().default(0),
    /** Flat delivery cost for the line in USD cents (not per unit). */
    deliveryCostCents: integer("delivery_cost_cents").notNull().default(0),
    notes: text("notes"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (table) => [
    index("parts_user_id_idx").on(table.userId),
    index("parts_record_id_idx").on(table.maintenanceRecordId),
    check("parts_name_not_blank", sql`btrim(${table.name}) <> ''`),
    check("parts_quantity_positive", sql`${table.quantity} > 0`),
    check("parts_unit_cost_non_negative", sql`${table.unitCostCents} >= 0`),
    check("parts_markup_non_negative", sql`${table.markupBps} >= 0`),
    check(
      "parts_delivery_cost_non_negative",
      sql`${table.deliveryCostCents} >= 0`,
    ),
    pgPolicy("parts_own", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: sql`${table.userId} = ${authUid}`,
      withCheck: sql`${table.userId} = ${authUid}`,
    }),
  ],
).enableRLS();

export const laborEntries = pgTable(
  "labor_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    maintenanceRecordId: uuid("maintenance_record_id")
      .notNull()
      .references(() => maintenanceRecords.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    hourlyRateCents: integer("hourly_rate_cents").notNull(),
    notes: text("notes"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (table) => [
    index("labor_entries_user_id_idx").on(table.userId),
    index("labor_entries_record_id_idx").on(table.maintenanceRecordId),
    check(
      "labor_description_not_blank",
      sql`btrim(${table.description}) <> ''`,
    ),
    check("labor_duration_positive", sql`${table.durationMinutes} > 0`),
    check("labor_rate_non_negative", sql`${table.hourlyRateCents} >= 0`),
    pgPolicy("labor_entries_own", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: sql`${table.userId} = ${authUid}`,
      withCheck: sql`${table.userId} = ${authUid}`,
    }),
  ],
).enableRLS();

export const photos = pgTable(
  "photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    maintenanceRecordId: uuid("maintenance_record_id")
      .notNull()
      .references(() => maintenanceRecords.id, { onDelete: "cascade" }),
    storagePath: text("storage_path").notNull(),
    photoType: photoType("photo_type").notNull().default("general"),
    caption: text("caption"),
    ...timestamps,
  },
  (table) => [
    index("photos_user_id_idx").on(table.userId),
    index("photos_record_id_idx").on(table.maintenanceRecordId),
    check("photos_storage_path_not_blank", sql`btrim(${table.storagePath}) <> ''`),
    pgPolicy("photos_own", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: sql`${table.userId} = ${authUid}`,
      withCheck: sql`${table.userId} = ${authUid}`,
    }),
  ],
).enableRLS();

/** Condition / intake photos on a vehicle (separate from cover and job photos). */
export const vehiclePhotos = pgTable(
  "vehicle_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    vehicleId: uuid("vehicle_id")
      .notNull()
      .references(() => vehicles.id, { onDelete: "cascade" }),
    storagePath: text("storage_path").notNull(),
    caption: text("caption"),
    ...timestamps,
  },
  (table) => [
    index("vehicle_photos_user_id_idx").on(table.userId),
    index("vehicle_photos_vehicle_id_idx").on(table.vehicleId),
    check(
      "vehicle_photos_storage_path_not_blank",
      sql`btrim(${table.storagePath}) <> ''`,
    ),
    pgPolicy("vehicle_photos_own", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: sql`${table.userId} = ${authUid}`,
      withCheck: sql`${table.userId} = ${authUid}`,
    }),
  ],
).enableRLS();

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
export type Customer = typeof customers.$inferSelect;
export type Vehicle = typeof vehicles.$inferSelect;
export type MaintenanceRecord = typeof maintenanceRecords.$inferSelect;
export type Part = typeof parts.$inferSelect;
export type LaborEntry = typeof laborEntries.$inferSelect;
export type Photo = typeof photos.$inferSelect;
export type VehiclePhoto = typeof vehiclePhotos.$inferSelect;
