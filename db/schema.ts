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
 * public.handle_new_user in db/extras.sql reads these to seed profiles / workshops
 * when there is no session yet (email confirmation).
 *
 * Drizzle 0.45 has no pgFunction/pgTrigger API — keep that SQL in db/extras.sql
 * (applied after every `npm run db:push`).
 */
export const signupProfileMetadataKeys = {
  displayName: "display_name",
  workshopName: "workshop_name",
  partsMarkupBps: "parts_markup_bps",
  defaultLaborRateCents: "default_labor_rate_cents",
  /** Present on invite signup; skip creating a solo workshop. */
  inviteToken: "invite_token",
} as const;

export function toSignupUserMetadata(columns: {
  displayName: string;
  workshopName: string;
  partsMarkupBps: number;
  defaultLaborRateCents: number;
}) {
  return {
    [signupProfileMetadataKeys.displayName]: columns.displayName,
    [signupProfileMetadataKeys.workshopName]: columns.workshopName,
    [signupProfileMetadataKeys.partsMarkupBps]: columns.partsMarkupBps,
    [signupProfileMetadataKeys.defaultLaborRateCents]:
      columns.defaultLaborRateCents,
  };
}

export function toInviteSignupUserMetadata(columns: {
  displayName: string;
  inviteToken: string;
}) {
  return {
    [signupProfileMetadataKeys.displayName]: columns.displayName,
    [signupProfileMetadataKeys.inviteToken]: columns.inviteToken,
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

/** ADR 0005. `administrator` is appended so `ALTER TYPE ... ADD VALUE` keeps existing order. */
export const workshopMemberRole = pgEnum("workshop_member_role", [
  "owner",
  "member",
  "administrator",
]);

/**
 * RLS helpers — must call SECURITY DEFINER functions from db/extras.sql.
 * Inline `workshop_members` subqueries recurse under RLS and return zero rows
 * for authenticated clients (membership lookup + all domain SELECTs fail).
 */
function memberOfWorkshop(workshopIdColumn: unknown) {
  return sql`public.is_workshop_member(${workshopIdColumn})`;
}

function ownerOfWorkshop(workshopIdColumn: unknown) {
  return sql`public.is_workshop_owner(${workshopIdColumn})`;
}

/** Owner or administrator (ADR 0005). */
function managerOfWorkshop(workshopIdColumn: unknown) {
  return sql`public.is_workshop_manager(${workshopIdColumn})`;
}

/** INSERT: member of workshop and row attributes the current user as creator. */
function memberInsertAsSelf(workshopIdColumn: unknown, createdByColumn: unknown) {
  return sql`public.is_workshop_member(${workshopIdColumn}) and ${createdByColumn} = ${authUid}`;
}

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey(),
    /** Person name (UI: Nombre). Nullable only for legacy backfill until prompted. */
    displayName: text("display_name"),
    /** Auth email mirror for teammate roster (not for login). */
    email: text("email"),
    ...timestamps,
  },
  (table) => [
    foreignKey({
      columns: [table.id],
      foreignColumns: [authUsers.id],
      name: "profiles_id_fkey",
    }).onDelete("cascade"),
    check(
      "profiles_display_name_not_blank",
      sql`${table.displayName} is null or btrim(${table.displayName}) <> ''`,
    ),
    pgPolicy("profiles_own", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: sql`${table.id} = ${authUid}`,
      withCheck: sql`${table.id} = ${authUid}`,
    }),
    /** Teammates can read display names for the member roster. */
    pgPolicy("profiles_workshop_peers_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: sql`${table.id} in (
        select wm.user_id from public.workshop_members wm
        where public.is_workshop_member(wm.workshop_id)
      )`,
    }),
  ],
).enableRLS();

export const workshops = pgTable(
  "workshops",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name"),
    partsMarkupBps: integer("parts_markup_bps").notNull().default(0),
    defaultLaborRateCents: integer("default_labor_rate_cents")
      .notNull()
      .default(0),
    ...timestamps,
  },
  (table) => [
    check("workshops_markup_non_negative", sql`${table.partsMarkupBps} >= 0`),
    check(
      "workshops_labor_non_negative",
      sql`${table.defaultLaborRateCents} >= 0`,
    ),
    pgPolicy("workshops_member_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: memberOfWorkshop(table.id),
    }),
    pgPolicy("workshops_owner_update", {
      as: "permissive",
      for: "update",
      to: authenticatedRole,
      using: ownerOfWorkshop(table.id),
      withCheck: ownerOfWorkshop(table.id),
    }),
    /** Inserts happen via SECURITY DEFINER trigger / invite accept. */
    pgPolicy("workshops_no_direct_insert", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`false`,
    }),
  ],
).enableRLS();

export const workshopMembers = pgTable(
  "workshop_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    role: workshopMemberRole("role").notNull().default("member"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("workshop_members_user_id_uidx").on(table.userId),
    uniqueIndex("workshop_members_workshop_user_uidx").on(
      table.workshopId,
      table.userId,
    ),
    index("workshop_members_workshop_id_idx").on(table.workshopId),
    pgPolicy("workshop_members_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      // Own row first (bootstraps lookup); definer helper for teammates.
      using: sql`${table.userId} = ${authUid} or public.is_workshop_member(${table.workshopId})`,
    }),
    /** Direct inserts blocked; SECURITY DEFINER paths create memberships. */
    pgPolicy("workshop_members_no_direct_write", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`false`,
    }),
  ],
).enableRLS();

export const workshopInvites = pgTable(
  "workshop_invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    /** SHA-256 hex of the raw invite token (raw token never stored). */
    tokenHash: text("token_hash").notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("workshop_invites_token_hash_uidx").on(table.tokenHash),
    index("workshop_invites_workshop_id_idx").on(table.workshopId),
    pgPolicy("workshop_invites_owner_all", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: ownerOfWorkshop(table.workshopId),
      withCheck: ownerOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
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
    index("customers_workshop_id_idx").on(table.workshopId),
    index("customers_created_by_idx").on(table.createdBy),
    check(
      "customers_name_not_blank",
      sql`btrim(${table.name}) <> ''`,
    ),
    check(
      "customers_phone_or_email",
      sql`btrim(coalesce(${table.phone}, '')) <> '' or btrim(coalesce(${table.email}, '')) <> ''`,
    ),
    pgPolicy("customers_workshop_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("customers_workshop_insert", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: memberInsertAsSelf(table.workshopId, table.createdBy),
    }),
    pgPolicy("customers_workshop_update", {
      as: "permissive",
      for: "update",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
      withCheck: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("customers_workshop_delete", {
      as: "permissive",
      for: "delete",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

export const vehicles = pgTable(
  "vehicles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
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
    index("vehicles_workshop_id_idx").on(table.workshopId),
    index("vehicles_created_by_idx").on(table.createdBy),
    index("vehicles_customer_id_idx").on(table.customerId),
    uniqueIndex("vehicles_registration_per_workshop")
      .on(table.workshopId, table.registration)
      .where(sql`${table.registration} is not null and btrim(${table.registration}) <> ''`),
    uniqueIndex("vehicles_vin_per_workshop")
      .on(table.workshopId, table.vin)
      .where(sql`${table.vin} is not null and btrim(${table.vin}) <> ''`),
    check("vehicles_year_range", sql`${table.year} >= 1950 and ${table.year} <= 2100`),
    check("vehicles_km_non_negative", sql`${table.currentKm} >= 0`),
    check("vehicles_make_not_blank", sql`btrim(${table.make}) <> ''`),
    check("vehicles_model_not_blank", sql`btrim(${table.model}) <> ''`),
    pgPolicy("vehicles_workshop_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("vehicles_workshop_insert", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: memberInsertAsSelf(table.workshopId, table.createdBy),
    }),
    pgPolicy("vehicles_workshop_update", {
      as: "permissive",
      for: "update",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
      withCheck: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("vehicles_workshop_delete", {
      as: "permissive",
      for: "delete",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

export const maintenanceRecords = pgTable(
  "maintenance_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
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
    index("maintenance_records_workshop_id_idx").on(table.workshopId),
    index("maintenance_records_created_by_idx").on(table.createdBy),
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
    pgPolicy("maintenance_records_workshop_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("maintenance_records_workshop_insert", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: memberInsertAsSelf(table.workshopId, table.createdBy),
    }),
    pgPolicy("maintenance_records_workshop_update", {
      as: "permissive",
      for: "update",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
      withCheck: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("maintenance_records_workshop_delete", {
      as: "permissive",
      for: "delete",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

export const parts = pgTable(
  "parts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    maintenanceRecordId: uuid("maintenance_record_id")
      .notNull()
      .references(() => maintenanceRecords.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    partNumber: text("part_number"),
    brand: text("brand"),
    quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
    unitCostCents: integer("unit_cost_cents").notNull(),
    /** Per-line workshop markup in basis points; seeded from workshop on create. */
    markupBps: integer("markup_bps").notNull().default(0),
    /** Flat delivery cost for the line in USD cents (not per unit). */
    deliveryCostCents: integer("delivery_cost_cents").notNull().default(0),
    notes: text("notes"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (table) => [
    index("parts_workshop_id_idx").on(table.workshopId),
    index("parts_created_by_idx").on(table.createdBy),
    index("parts_record_id_idx").on(table.maintenanceRecordId),
    check("parts_name_not_blank", sql`btrim(${table.name}) <> ''`),
    check("parts_quantity_positive", sql`${table.quantity} > 0`),
    check("parts_unit_cost_non_negative", sql`${table.unitCostCents} >= 0`),
    check("parts_markup_non_negative", sql`${table.markupBps} >= 0`),
    check(
      "parts_delivery_cost_non_negative",
      sql`${table.deliveryCostCents} >= 0`,
    ),
    pgPolicy("parts_workshop_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("parts_workshop_insert", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: memberInsertAsSelf(table.workshopId, table.createdBy),
    }),
    pgPolicy("parts_workshop_update", {
      as: "permissive",
      for: "update",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
      withCheck: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("parts_workshop_delete", {
      as: "permissive",
      for: "delete",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

export const laborEntries = pgTable(
  "labor_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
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
    index("labor_entries_workshop_id_idx").on(table.workshopId),
    index("labor_entries_created_by_idx").on(table.createdBy),
    index("labor_entries_record_id_idx").on(table.maintenanceRecordId),
    check(
      "labor_description_not_blank",
      sql`btrim(${table.description}) <> ''`,
    ),
    check("labor_duration_positive", sql`${table.durationMinutes} > 0`),
    check("labor_rate_non_negative", sql`${table.hourlyRateCents} >= 0`),
    pgPolicy("labor_entries_workshop_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("labor_entries_workshop_insert", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: memberInsertAsSelf(table.workshopId, table.createdBy),
    }),
    pgPolicy("labor_entries_workshop_update", {
      as: "permissive",
      for: "update",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
      withCheck: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("labor_entries_workshop_delete", {
      as: "permissive",
      for: "delete",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

/**
 * Workshop-scoped labor roles (e.g. “Trabajador principal” → 35%).
 * Default share is stored in basis points (3500 = 35.00%).
 */
export const laborRoles = pgTable(
  "labor_roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    defaultShareBps: integer("default_share_bps").notNull(),
    status: entityStatus("status").notNull().default("active"),
    ...timestamps,
  },
  (table) => [
    index("labor_roles_workshop_id_idx").on(table.workshopId),
    index("labor_roles_created_by_idx").on(table.createdBy),
    check("labor_roles_name_not_blank", sql`btrim(${table.name}) <> ''`),
    check(
      "labor_roles_share_range",
      sql`${table.defaultShareBps} > 0 and ${table.defaultShareBps} <= 10000`,
    ),
    pgPolicy("labor_roles_workshop_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
    /** Catalog is workshop configuration: owner writes, everyone reads (ADR 0005). */
    pgPolicy("labor_roles_owner_insert", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`public.is_workshop_owner(${table.workshopId}) and ${table.createdBy} = ${authUid}`,
    }),
    pgPolicy("labor_roles_owner_update", {
      as: "permissive",
      for: "update",
      to: authenticatedRole,
      using: ownerOfWorkshop(table.workshopId),
      withCheck: ownerOfWorkshop(table.workshopId),
    }),
    pgPolicy("labor_roles_owner_delete", {
      as: "permissive",
      for: "delete",
      to: authenticatedRole,
      using: ownerOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

/**
 * Per labor-line share assignments. Share is explicit (bps) so history stays
 * auditable even if the role default changes later. `maintenance_record_id`
 * is denormalized for job-scoped queries (same pattern as `workshop_id`).
 */
export const laborAssignments = pgTable(
  "labor_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    maintenanceRecordId: uuid("maintenance_record_id")
      .notNull()
      .references(() => maintenanceRecords.id, { onDelete: "cascade" }),
    laborEntryId: uuid("labor_entry_id")
      .notNull()
      .references(() => laborEntries.id, { onDelete: "cascade" }),
    laborRoleId: uuid("labor_role_id").references(() => laborRoles.id, {
      onDelete: "set null",
    }),
    /** Workshop member when assigning an account; null for named workers. */
    memberUserId: uuid("member_user_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    /** Free-text name when the worker has no workshop account. */
    workerName: text("worker_name"),
    shareBps: integer("share_bps").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (table) => [
    index("labor_assignments_workshop_id_idx").on(table.workshopId),
    index("labor_assignments_created_by_idx").on(table.createdBy),
    index("labor_assignments_record_id_idx").on(table.maintenanceRecordId),
    index("labor_assignments_labor_entry_id_idx").on(table.laborEntryId),
    index("labor_assignments_role_id_idx").on(table.laborRoleId),
    check(
      "labor_assignments_share_range",
      sql`${table.shareBps} > 0 and ${table.shareBps} <= 10000`,
    ),
    check(
      "labor_assignments_worker_present",
      sql`(
        ${table.memberUserId} is not null
        and ( ${table.workerName} is null or btrim(${table.workerName}) = '' )
      ) or (
        ${table.memberUserId} is null
        and ${table.workerName} is not null
        and btrim(${table.workerName}) <> ''
      )`,
    ),
    pgPolicy("labor_assignments_workshop_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("labor_assignments_workshop_insert", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: memberInsertAsSelf(table.workshopId, table.createdBy),
    }),
    pgPolicy("labor_assignments_workshop_update", {
      as: "permissive",
      for: "update",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
      withCheck: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("labor_assignments_workshop_delete", {
      as: "permissive",
      for: "delete",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

export const photos = pgTable(
  "photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    maintenanceRecordId: uuid("maintenance_record_id")
      .notNull()
      .references(() => maintenanceRecords.id, { onDelete: "cascade" }),
    storagePath: text("storage_path").notNull(),
    photoType: photoType("photo_type").notNull().default("general"),
    caption: text("caption"),
    ...timestamps,
  },
  (table) => [
    index("photos_workshop_id_idx").on(table.workshopId),
    index("photos_created_by_idx").on(table.createdBy),
    index("photos_record_id_idx").on(table.maintenanceRecordId),
    check("photos_storage_path_not_blank", sql`btrim(${table.storagePath}) <> ''`),
    pgPolicy("photos_workshop_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("photos_workshop_insert", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: memberInsertAsSelf(table.workshopId, table.createdBy),
    }),
    pgPolicy("photos_workshop_update", {
      as: "permissive",
      for: "update",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
      withCheck: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("photos_workshop_delete", {
      as: "permissive",
      for: "delete",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

/** Condition / intake photos on a vehicle (separate from cover and job photos). */
export const vehiclePhotos = pgTable(
  "vehicle_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    vehicleId: uuid("vehicle_id")
      .notNull()
      .references(() => vehicles.id, { onDelete: "cascade" }),
    storagePath: text("storage_path").notNull(),
    caption: text("caption"),
    ...timestamps,
  },
  (table) => [
    index("vehicle_photos_workshop_id_idx").on(table.workshopId),
    index("vehicle_photos_created_by_idx").on(table.createdBy),
    index("vehicle_photos_vehicle_id_idx").on(table.vehicleId),
    check(
      "vehicle_photos_storage_path_not_blank",
      sql`btrim(${table.storagePath}) <> ''`,
    ),
    pgPolicy("vehicle_photos_workshop_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("vehicle_photos_workshop_insert", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: memberInsertAsSelf(table.workshopId, table.createdBy),
    }),
    pgPolicy("vehicle_photos_workshop_update", {
      as: "permissive",
      for: "update",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
      withCheck: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("vehicle_photos_workshop_delete", {
      as: "permissive",
      for: "delete",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

/**
 * Owner-configured workshop payment methods (Venezuela-oriented kinds).
 * Structured destination fields; unused fields stay null per kind.
 */
export const paymentMethodKind = pgEnum("payment_method_kind", [
  "pago_movil",
  "transferencia",
  "zelle",
  "binance",
  "efectivo",
]);

export const workshopPaymentMethods = pgTable(
  "workshop_payment_methods",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    kind: paymentMethodKind("kind").notNull(),
    enabled: boolean("enabled").notNull().default(false),
    /** Pago móvil / transferencia */
    banco: text("banco"),
    /** Pago móvil */
    telefono: text("telefono"),
    /** Pago móvil / transferencia */
    cedula: text("cedula"),
    /** Transferencia */
    numeroCuenta: text("numero_cuenta"),
    /** Zelle */
    email: text("email"),
    /** Binance email / id */
    binanceId: text("binance_id"),
    ...timestamps,
  },
  (table) => [
    index("workshop_payment_methods_workshop_id_idx").on(table.workshopId),
    uniqueIndex("workshop_payment_methods_workshop_kind_uidx").on(
      table.workshopId,
      table.kind,
    ),
    pgPolicy("workshop_payment_methods_owner_all", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: ownerOfWorkshop(table.workshopId),
      withCheck: ownerOfWorkshop(table.workshopId),
    }),
    /** Administrators read the owner's payout destinations for nómina. */
    pgPolicy("workshop_payment_methods_manager_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: managerOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

/**
 * Owner liquidations: draft → send for payment → client review → admin confirm.
 * Public access is via share_token + SECURITY DEFINER RPCs in db/extras.sql.
 */
export const liquidationStatus = pgEnum("liquidation_status", [
  "in_progress",
  "waiting_on_payment",
  "in_review",
  "completed",
  "cancelled",
]);

export const liquidations = pgTable(
  "liquidations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    status: liquidationStatus("status").notNull().default("in_progress"),
    shareToken: uuid("share_token").notNull().defaultRandom(),
    /** Client claim while in_review / after submit. */
    clientPaymentMethodId: uuid("client_payment_method_id").references(
      () => workshopPaymentMethods.id,
      { onDelete: "set null" },
    ),
    clientPaymentMethodKind: paymentMethodKind("client_payment_method_kind"),
    clientPaymentReference: text("client_payment_reference"),
    /** Payment screenshot under workshop-media (required on client/owner claim). */
    clientPaymentProofPath: text("client_payment_proof_path"),
    clientSubmittedAt: timestamp("client_submitted_at", { withTimezone: true }),
    /** Admin settlement on completed. */
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    confirmedBy: uuid("confirmed_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
    totalCents: integer("total_cents"),
    ...timestamps,
  },
  (table) => [
    index("liquidations_workshop_id_idx").on(table.workshopId),
    index("liquidations_customer_id_idx").on(table.customerId),
    index("liquidations_status_idx").on(table.workshopId, table.status),
    uniqueIndex("liquidations_share_token_uidx").on(table.shareToken),
    uniqueIndex("liquidations_one_open_per_customer_uidx")
      .on(table.workshopId, table.customerId)
      .where(
        sql`${table.status} in ('in_progress', 'waiting_on_payment', 'in_review')`,
      ),
    check(
      "liquidations_total_positive_when_set",
      sql`${table.totalCents} is null or ${table.totalCents} > 0`,
    ),
    check(
      "liquidations_proof_path_not_blank",
      sql`${table.clientPaymentProofPath} is null or btrim(${table.clientPaymentProofPath}) <> ''`,
    ),
    /** Members need status for sync auto-attach; writes stay manager-only. */
    pgPolicy("liquidations_member_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("liquidations_manager_insert", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`public.is_workshop_manager(${table.workshopId}) and ${table.createdBy} = ${authUid}`,
    }),
    pgPolicy("liquidations_manager_update", {
      as: "permissive",
      for: "update",
      to: authenticatedRole,
      using: managerOfWorkshop(table.workshopId),
      withCheck: managerOfWorkshop(table.workshopId),
    }),
    pgPolicy("liquidations_manager_delete", {
      as: "permissive",
      for: "delete",
      to: authenticatedRole,
      using: managerOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

export const liquidatableKind = pgEnum("liquidatable_kind", [
  "part_base",
  "part_delivery",
  "part_markup",
  "labor",
]);

export const liquidatableUnitStatus = pgEnum("liquidatable_unit_status", [
  "free",
  "attached",
  "liquidated",
]);

export const liquidatableUnits = pgTable(
  "liquidatable_units",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    maintenanceRecordId: uuid("maintenance_record_id")
      .notNull()
      .references(() => maintenanceRecords.id, { onDelete: "cascade" }),
    partId: uuid("part_id").references(() => parts.id, { onDelete: "set null" }),
    laborEntryId: uuid("labor_entry_id").references(() => laborEntries.id, {
      onDelete: "set null",
    }),
    kind: liquidatableKind("kind").notNull(),
    /** Snapshot label (part name or labor description) for history. */
    label: text("label").notNull(),
    amountCents: integer("amount_cents").notNull(),
    status: liquidatableUnitStatus("status").notNull().default("free"),
    liquidationId: uuid("liquidation_id").references(() => liquidations.id, {
      onDelete: "set null",
    }),
    ...timestamps,
  },
  (table) => [
    index("liquidatable_units_workshop_id_idx").on(table.workshopId),
    index("liquidatable_units_customer_id_idx").on(table.customerId),
    index("liquidatable_units_record_id_idx").on(table.maintenanceRecordId),
    index("liquidatable_units_liquidation_id_idx").on(table.liquidationId),
    index("liquidatable_units_status_idx").on(table.workshopId, table.status),
    check("liquidatable_units_label_not_blank", sql`btrim(${table.label}) <> ''`),
    check("liquidatable_units_amount_positive", sql`${table.amountCents} > 0`),
    check(
      "liquidatable_units_source_xor",
      sql`(
        (${table.kind} in ('part_base', 'part_delivery', 'part_markup') and ${table.partId} is not null and ${table.laborEntryId} is null)
        or (${table.kind} = 'labor' and ${table.laborEntryId} is not null and ${table.partId} is null)
        or (${table.status} = 'liquidated')
      )`,
    ),
    check(
      "liquidatable_units_liquidation_fk_state",
      sql`(
        (${table.status} = 'free' and ${table.liquidationId} is null)
        or (${table.status} in ('attached', 'liquidated') and ${table.liquidationId} is not null)
      )`,
    ),
    pgPolicy("liquidatable_units_workshop_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("liquidatable_units_workshop_insert", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: memberInsertAsSelf(table.workshopId, table.createdBy),
    }),
    pgPolicy("liquidatable_units_workshop_update", {
      as: "permissive",
      for: "update",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
      withCheck: memberOfWorkshop(table.workshopId),
    }),
    pgPolicy("liquidatable_units_workshop_delete", {
      as: "permissive",
      for: "delete",
      to: authenticatedRole,
      using: memberOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

/**
 * Payment plans (abonos) on a frozen liquidación — #191.
 * Units stay attached until the plan settles; do not release remainders to free.
 * Owner writes; managers may read. Public installment access is via share_token RPCs.
 */
export const liquidationPaymentPlanStatus = pgEnum(
  "liquidation_payment_plan_status",
  ["active", "settled"],
);

export const liquidationInstallmentStatus = pgEnum(
  "liquidation_installment_status",
  ["waiting_on_payment", "in_review", "paid", "cancelled"],
);

export const liquidationPaymentPlans = pgTable(
  "liquidation_payment_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    liquidationId: uuid("liquidation_id")
      .notNull()
      .references(() => liquidations.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    status: liquidationPaymentPlanStatus("status").notNull().default("active"),
    /** Snapshot of attached unit sum when the plan was created. */
    orderTotalCents: integer("order_total_cents").notNull(),
    settledAt: timestamp("settled_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("liquidation_payment_plans_workshop_id_idx").on(table.workshopId),
    uniqueIndex("liquidation_payment_plans_liquidation_uidx").on(
      table.liquidationId,
    ),
    check(
      "liquidation_payment_plans_order_total_positive",
      sql`${table.orderTotalCents} > 0`,
    ),
    pgPolicy("liquidation_payment_plans_manager_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: managerOfWorkshop(table.workshopId),
    }),
    pgPolicy("liquidation_payment_plans_owner_insert", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`public.is_workshop_owner(${table.workshopId}) and ${table.createdBy} = ${authUid}`,
    }),
    pgPolicy("liquidation_payment_plans_owner_update", {
      as: "permissive",
      for: "update",
      to: authenticatedRole,
      using: ownerOfWorkshop(table.workshopId),
      withCheck: ownerOfWorkshop(table.workshopId),
    }),
    pgPolicy("liquidation_payment_plans_owner_delete", {
      as: "permissive",
      for: "delete",
      to: authenticatedRole,
      using: ownerOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

export const liquidationInstallments = pgTable(
  "liquidation_installments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => liquidationPaymentPlans.id, { onDelete: "cascade" }),
    liquidationId: uuid("liquidation_id")
      .notNull()
      .references(() => liquidations.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    dueOn: date("due_on").notNull(),
    percentBps: integer("percent_bps").notNull(),
    amountCents: integer("amount_cents").notNull(),
    shareToken: uuid("share_token").notNull().defaultRandom(),
    status: liquidationInstallmentStatus("status")
      .notNull()
      .default("waiting_on_payment"),
    clientPaymentMethodId: uuid("client_payment_method_id").references(
      () => workshopPaymentMethods.id,
      { onDelete: "set null" },
    ),
    clientPaymentMethodKind: paymentMethodKind("client_payment_method_kind"),
    clientPaymentReference: text("client_payment_reference"),
    clientPaymentProofPath: text("client_payment_proof_path"),
    clientSubmittedAt: timestamp("client_submitted_at", { withTimezone: true }),
    paidAmountCents: integer("paid_amount_cents"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    confirmedBy: uuid("confirmed_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelledReason: text("cancelled_reason"),
    notes: text("notes"),
    ...timestamps,
  },
  (table) => [
    index("liquidation_installments_workshop_id_idx").on(table.workshopId),
    index("liquidation_installments_plan_id_idx").on(table.planId),
    index("liquidation_installments_liquidation_id_idx").on(table.liquidationId),
    uniqueIndex("liquidation_installments_share_token_uidx").on(
      table.shareToken,
    ),
    uniqueIndex("liquidation_installments_plan_seq_uidx").on(
      table.planId,
      table.seq,
    ),
    check(
      "liquidation_installments_seq_positive",
      sql`${table.seq} > 0`,
    ),
    check(
      "liquidation_installments_percent_bps_range",
      sql`${table.percentBps} > 0 and ${table.percentBps} <= 10000`,
    ),
    check(
      "liquidation_installments_amount_positive",
      sql`${table.amountCents} > 0`,
    ),
    check(
      "liquidation_installments_paid_amount_positive_when_set",
      sql`${table.paidAmountCents} is null or ${table.paidAmountCents} > 0`,
    ),
    check(
      "liquidation_installments_proof_path_not_blank",
      sql`${table.clientPaymentProofPath} is null or btrim(${table.clientPaymentProofPath}) <> ''`,
    ),
    pgPolicy("liquidation_installments_manager_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: managerOfWorkshop(table.workshopId),
    }),
    pgPolicy("liquidation_installments_owner_insert", {
      as: "permissive",
      for: "insert",
      to: authenticatedRole,
      withCheck: ownerOfWorkshop(table.workshopId),
    }),
    pgPolicy("liquidation_installments_owner_update", {
      as: "permissive",
      for: "update",
      to: authenticatedRole,
      using: ownerOfWorkshop(table.workshopId),
      withCheck: ownerOfWorkshop(table.workshopId),
    }),
    pgPolicy("liquidation_installments_owner_delete", {
      as: "permissive",
      for: "delete",
      to: authenticatedRole,
      using: ownerOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

/**
 * Workshop Caja cash ledger (ADR 0009 Slice 1 / #176).
 * Balance is derived (credits − debits). Owner-only until ADR 0005.
 * Payout kinds (nómina / proveedor / utilidad) used from Slice 3 (#178) onward.
 */
export const cajaMovementDirection = pgEnum("caja_movement_direction", [
  "credit",
  "debit",
]);

export const cajaMovementKind = pgEnum("caja_movement_kind", [
  "liquidation_credit",
  "nomina_payout",
  "proveedor_payout",
  "utilidad_retiro",
]);

export const cajaMovements = pgTable(
  "caja_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    direction: cajaMovementDirection("direction").notNull(),
    kind: cajaMovementKind("kind").notNull(),
    /** Always positive; sign comes from direction. */
    amountCents: integer("amount_cents").notNull(),
    liquidationId: uuid("liquidation_id").references(() => liquidations.id, {
      onDelete: "restrict",
    }),
    notes: text("notes"),
    ...timestamps,
  },
  (table) => [
    index("caja_movements_workshop_id_idx").on(table.workshopId),
    index("caja_movements_workshop_created_at_idx").on(
      table.workshopId,
      table.createdAt,
    ),
    index("caja_movements_liquidation_id_idx").on(table.liquidationId),
    uniqueIndex("caja_movements_workshop_liquidation_uidx")
      .on(table.workshopId, table.liquidationId)
      .where(sql`${table.liquidationId} is not null`),
    check("caja_movements_amount_positive", sql`${table.amountCents} > 0`),
    check(
      "caja_movements_liquidation_credit_shape",
      sql`(
        (${table.kind} <> 'liquidation_credit')
        or (
          ${table.direction} = 'credit'
          and ${table.liquidationId} is not null
        )
      )`,
    ),
    check(
      "caja_movements_payout_debit_shape",
      sql`(
        (${table.kind} not in ('nomina_payout', 'proveedor_payout', 'utilidad_retiro'))
        or (${table.direction} = 'debit')
      )`,
    ),
    /** Managers run the ledger; utilidad retiro (owner profit) stays owner-only. */
    pgPolicy("caja_movements_manager_all", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: managerOfWorkshop(table.workshopId),
      withCheck: sql`public.is_workshop_manager(${table.workshopId}) and (${table.kind} <> 'utilidad_retiro' or public.is_workshop_owner(${table.workshopId}))`,
    }),
  ],
).enableRLS();

/**
 * Outbound member payment destinations (ADR 0009 / #177).
 * Same kind + field shape as workshop_payment_methods; bonded to a member.
 */
export const memberPaymentMethods = pgTable(
  "member_payment_methods",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    memberUserId: uuid("member_user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    kind: paymentMethodKind("kind").notNull(),
    enabled: boolean("enabled").notNull().default(false),
    banco: text("banco"),
    telefono: text("telefono"),
    cedula: text("cedula"),
    numeroCuenta: text("numero_cuenta"),
    email: text("email"),
    binanceId: text("binance_id"),
    ...timestamps,
  },
  (table) => [
    index("member_payment_methods_workshop_id_idx").on(table.workshopId),
    index("member_payment_methods_member_user_id_idx").on(table.memberUserId),
    uniqueIndex("member_payment_methods_workshop_member_kind_uidx").on(
      table.workshopId,
      table.memberUserId,
      table.kind,
    ),
    pgPolicy("member_payment_methods_manager_all", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: managerOfWorkshop(table.workshopId),
      withCheck: managerOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

/** Service-provider log book kinds (Finanzas → Proveedores). */
export const serviceProviderKind = pgEnum("service_provider_kind", [
  "delivery",
  "parts_store",
  "machine_shop",
  "other",
]);

/**
 * Service providers (ADR 0009 / #177). Owner CRUD under Finanzas.
 * Payment destinations live in provider_payment_methods.
 */
export const serviceProviders = pgTable(
  "service_providers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    kind: serviceProviderKind("kind").notNull(),
    notes: text("notes"),
    status: entityStatus("status").notNull().default("active"),
    ...timestamps,
  },
  (table) => [
    index("service_providers_workshop_id_idx").on(table.workshopId),
    index("service_providers_workshop_status_idx").on(
      table.workshopId,
      table.status,
    ),
    check("service_providers_name_not_blank", sql`btrim(${table.name}) <> ''`),
    pgPolicy("service_providers_manager_all", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: managerOfWorkshop(table.workshopId),
      withCheck: managerOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

/**
 * Provider outbound payment destinations — same shape as workshop methods.
 */
export const providerPaymentMethods = pgTable(
  "provider_payment_methods",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    providerId: uuid("provider_id")
      .notNull()
      .references(() => serviceProviders.id, { onDelete: "cascade" }),
    kind: paymentMethodKind("kind").notNull(),
    enabled: boolean("enabled").notNull().default(false),
    banco: text("banco"),
    telefono: text("telefono"),
    cedula: text("cedula"),
    numeroCuenta: text("numero_cuenta"),
    email: text("email"),
    binanceId: text("binance_id"),
    ...timestamps,
  },
  (table) => [
    index("provider_payment_methods_workshop_id_idx").on(table.workshopId),
    index("provider_payment_methods_provider_id_idx").on(table.providerId),
    uniqueIndex("provider_payment_methods_provider_kind_uidx").on(
      table.providerId,
      table.kind,
    ),
    pgPolicy("provider_payment_methods_manager_all", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: managerOfWorkshop(table.workshopId),
      withCheck: managerOfWorkshop(table.workshopId),
    }),
  ],
).enableRLS();

/**
 * Payable / shop lines (ADR 0009 Slice 3 / #178).
 * Labor auto-splits to members; markup/delivery start free until assigned;
 * part_base is a non-assignable shop recovery line (Resumen history, not a payout).
 */
export const payableOweKind = pgEnum("payable_owe_kind", [
  "labor",
  "part_markup",
  "part_delivery",
  "part_base",
]);

export const payableOweStatus = pgEnum("payable_owe_status", [
  "free",
  "assigned",
  "paid",
  /** Shop recovery (part_base only) — never assignable / never person-paid. */
  "shop",
]);

export const payableOweAssigneeKind = pgEnum("payable_owe_assignee_kind", [
  "member",
  "provider",
]);

/** Where the payout destination row lives (polymorphic id + kind). */
export const payableOweDestinationSource = pgEnum(
  "payable_owe_destination_source",
  ["workshop_method", "member_method", "provider_method"],
);

export const payableOweLines = pgTable(
  "payable_owe_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    liquidatableUnitId: uuid("liquidatable_unit_id")
      .notNull()
      .references(() => liquidatableUnits.id, { onDelete: "restrict" }),
    liquidationId: uuid("liquidation_id")
      .notNull()
      .references(() => liquidations.id, { onDelete: "restrict" }),
    /** Set for labor splits (member or named-worker assignment). */
    laborAssignmentId: uuid("labor_assignment_id").references(
      () => laborAssignments.id,
      { onDelete: "set null" },
    ),
    kind: payableOweKind("kind").notNull(),
    label: text("label").notNull(),
    amountCents: integer("amount_cents").notNull(),
    status: payableOweStatus("status").notNull().default("free"),
    assigneeKind: payableOweAssigneeKind("assignee_kind"),
    memberUserId: uuid("member_user_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    providerId: uuid("provider_id").references(() => serviceProviders.id, {
      onDelete: "set null",
    }),
    /** Snapshot when labor came from a named worker without an account. */
    workerNameSnapshot: text("worker_name_snapshot"),
    paidAt: timestamp("paid_at", { withTimezone: true, mode: "string" }),
    paidBy: uuid("paid_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    cajaMovementId: uuid("caja_movement_id").references(() => cajaMovements.id, {
      onDelete: "set null",
    }),
    paymentDestinationSource: payableOweDestinationSource(
      "payment_destination_source",
    ),
    paymentDestinationId: uuid("payment_destination_id"),
    paymentDestinationKind: paymentMethodKind("payment_destination_kind"),
    ...timestamps,
  },
  (table) => [
    index("payable_owe_lines_workshop_id_idx").on(table.workshopId),
    index("payable_owe_lines_liquidation_id_idx").on(table.liquidationId),
    index("payable_owe_lines_status_idx").on(table.workshopId, table.status),
    index("payable_owe_lines_member_status_idx").on(
      table.workshopId,
      table.memberUserId,
      table.status,
    ),
    index("payable_owe_lines_provider_status_idx").on(
      table.workshopId,
      table.providerId,
      table.status,
    ),
    uniqueIndex("payable_owe_lines_part_unit_uidx")
      .on(table.liquidatableUnitId)
      .where(
        sql`${table.kind} in ('part_markup', 'part_delivery', 'part_base')`,
      ),
    uniqueIndex("payable_owe_lines_labor_assignment_uidx")
      .on(table.liquidatableUnitId, table.laborAssignmentId)
      .where(sql`${table.laborAssignmentId} is not null`),
    check("payable_owe_lines_label_not_blank", sql`btrim(${table.label}) <> ''`),
    check("payable_owe_lines_amount_positive", sql`${table.amountCents} > 0`),
    check(
      "payable_owe_lines_kind_shape",
      sql`(
        (${table.kind} = 'labor' and ${table.laborAssignmentId} is not null)
        or (
          ${table.kind} in ('part_markup', 'part_delivery', 'part_base')
          and ${table.laborAssignmentId} is null
        )
      )`,
    ),
    check(
      "payable_owe_lines_status_assignee",
      sql`(
        (
          ${table.status} = 'shop'
          and ${table.kind} = 'part_base'
          and ${table.assigneeKind} is null
          and ${table.memberUserId} is null
          and ${table.providerId} is null
          and ${table.paidAt} is null
          and ${table.cajaMovementId} is null
        )
        or (
          ${table.status} = 'free'
          and ${table.kind} <> 'part_base'
          and ${table.assigneeKind} is null
          and ${table.memberUserId} is null
          and ${table.providerId} is null
          and ${table.paidAt} is null
          and ${table.cajaMovementId} is null
        )
        or (
          ${table.status} = 'assigned'
          and ${table.kind} <> 'part_base'
          and (
            (
              ${table.assigneeKind} = 'member'
              and ${table.memberUserId} is not null
              and ${table.providerId} is null
            )
            or (
              ${table.assigneeKind} = 'provider'
              and ${table.providerId} is not null
              and ${table.memberUserId} is null
            )
          )
          and ${table.paidAt} is null
          and ${table.cajaMovementId} is null
        )
        or (
          ${table.status} = 'paid'
          and ${table.kind} <> 'part_base'
          and (
            (
              ${table.assigneeKind} = 'member'
              and ${table.memberUserId} is not null
              and ${table.providerId} is null
            )
            or (
              ${table.assigneeKind} = 'provider'
              and ${table.providerId} is not null
              and ${table.memberUserId} is null
            )
          )
          and ${table.paidAt} is not null
          and ${table.paidBy} is not null
          and ${table.cajaMovementId} is not null
          and ${table.paymentDestinationSource} is not null
          and ${table.paymentDestinationId} is not null
          and ${table.paymentDestinationKind} is not null
        )
      )`,
    ),
    pgPolicy("payable_owe_lines_manager_all", {
      as: "permissive",
      for: "all",
      to: authenticatedRole,
      using: managerOfWorkshop(table.workshopId),
      withCheck: managerOfWorkshop(table.workshopId),
    }),
    pgPolicy("payable_owe_lines_member_select", {
      as: "permissive",
      for: "select",
      to: authenticatedRole,
      using: sql`${table.memberUserId} = ${authUid} and public.is_workshop_member(${table.workshopId})`,
    }),
  ],
).enableRLS();

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
export type Workshop = typeof workshops.$inferSelect;
export type WorkshopMember = typeof workshopMembers.$inferSelect;
export type WorkshopInvite = typeof workshopInvites.$inferSelect;
export type Customer = typeof customers.$inferSelect;
export type Vehicle = typeof vehicles.$inferSelect;
export type MaintenanceRecord = typeof maintenanceRecords.$inferSelect;
export type Part = typeof parts.$inferSelect;
export type LaborEntry = typeof laborEntries.$inferSelect;
export type LaborRole = typeof laborRoles.$inferSelect;
export type LaborAssignment = typeof laborAssignments.$inferSelect;
export type Photo = typeof photos.$inferSelect;
export type VehiclePhoto = typeof vehiclePhotos.$inferSelect;
export type WorkshopPaymentMethod = typeof workshopPaymentMethods.$inferSelect;
export type Liquidation = typeof liquidations.$inferSelect;
export type LiquidatableUnit = typeof liquidatableUnits.$inferSelect;
export type LiquidationPaymentPlan =
  typeof liquidationPaymentPlans.$inferSelect;
export type LiquidationInstallment =
  typeof liquidationInstallments.$inferSelect;
export type CajaMovement = typeof cajaMovements.$inferSelect;
export type MemberPaymentMethod = typeof memberPaymentMethods.$inferSelect;
export type ServiceProvider = typeof serviceProviders.$inferSelect;
export type ProviderPaymentMethod = typeof providerPaymentMethods.$inferSelect;
export type PayableOweLine = typeof payableOweLines.$inferSelect;
