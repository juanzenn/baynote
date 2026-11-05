#!/usr/bin/env node
/**
 * Seed a believable demo workshop for ONE existing auth user.
 *
 * Safety:
 * - Refuses to run without --confirm-demo-seed
 * - Targets only --email=… (never “all users”)
 * - Aborts if that user already has customers unless --force
 *
 * Usage:
 *   node scripts/seed-demo.mjs \
 *     --email=demo@example.com --confirm-demo-seed
 *
 * Optional: set ALLOW_SEED_PROJECT_REF to the Supabase project ref
 * (`https://<ref>.supabase.co`) so the script refuses other projects.
 *
 * Requires SUPABASE_SERVICE_ROLE_KEY + NEXT_PUBLIC_SUPABASE_URL.
 * Does not wipe other workshops. Prefer a dedicated demo account.
 */

import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

function arg(name) {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  if (hit) return hit.slice(prefix.length);
  return process.argv.includes(`--${name}`) ? true : null;
}

function fail(message) {
  console.error(`seed-demo: ${message}`);
  process.exit(1);
}

const email = arg("email");
const confirmed = Boolean(arg("confirm-demo-seed"));
const force = Boolean(arg("force"));

if (!email || typeof email !== "string") {
  fail("Pass --email=demo@example.com (existing Supabase auth user).");
}
if (!confirmed) {
  fail(
    "Refusing to run. Pass --confirm-demo-seed after you verify this is a demo account (not a friend’s live workshop).",
  );
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  fail("Need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
}

const allowRef = process.env.ALLOW_SEED_PROJECT_REF?.trim();
if (allowRef) {
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    fail("NEXT_PUBLIC_SUPABASE_URL is not a valid URL.");
  }
  const projectRef = host.endsWith(".supabase.co")
    ? host.slice(0, -".supabase.co".length)
    : host;
  if (projectRef !== allowRef) {
    fail(
      `Refusing to seed: project ref "${projectRef}" does not match ALLOW_SEED_PROJECT_REF="${allowRef}".`,
    );
  }
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

/** Tiny valid JPEG (1×1) for before/after demo photos. */
const TINY_JPEG = Buffer.from(
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBEQCEAwA/AL+AAf/Z",
  "base64",
);

async function findUserIdByEmail(target) {
  let page = 1;
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) fail(error.message);
    const hit = data.users.find(
      (u) => u.email?.toLowerCase() === target.toLowerCase(),
    );
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
    page += 1;
  }
}

async function ensureWorkshop(userId) {
  const { error: profileError } = await admin.from("profiles").upsert(
    {
      id: userId,
      display_name: "Demo",
      email,
    },
    { onConflict: "id" },
  );
  if (profileError) fail(`profile: ${profileError.message}`);

  const { data: membership, error: memberErr } = await admin
    .from("workshop_members")
    .select("workshop_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (memberErr) fail(memberErr.message);

  if (membership?.workshop_id) {
    const { error } = await admin
      .from("workshops")
      .update({
        name: "Taller El Motor",
        parts_markup_bps: 2500,
        default_labor_rate_cents: 2500,
      })
      .eq("id", membership.workshop_id);
    if (error) fail(`workshop update: ${error.message}`);
    return membership.workshop_id;
  }

  const workshopId = randomUUID();
  const { error: wErr } = await admin.from("workshops").insert({
    id: workshopId,
    name: "Taller El Motor",
    parts_markup_bps: 2500,
    default_labor_rate_cents: 2500,
  });
  if (wErr) fail(`workshop: ${wErr.message}`);

  const { error: mErr } = await admin.from("workshop_members").insert({
    workshop_id: workshopId,
    user_id: userId,
    role: "owner",
  });
  if (mErr) fail(`membership: ${mErr.message}`);
  return workshopId;
}

async function insertCustomer(workshopId, userId, row) {
  const id = randomUUID();
  const { error } = await admin.from("customers").insert({
    id,
    workshop_id: workshopId,
    created_by: userId,
    ...row,
  });
  if (error) fail(`customer: ${error.message}`);
  return id;
}

async function insertVehicle(workshopId, userId, customerId, row) {
  const id = randomUUID();
  const { error } = await admin.from("vehicles").insert({
    id,
    workshop_id: workshopId,
    created_by: userId,
    customer_id: customerId,
    ...row,
  });
  if (error) fail(`vehicle: ${error.message}`);
  return id;
}

async function insertRecord(workshopId, userId, vehicleId, row) {
  const id = randomUUID();
  const { error } = await admin.from("maintenance_records").insert({
    id,
    workshop_id: workshopId,
    created_by: userId,
    vehicle_id: vehicleId,
    ...row,
  });
  if (error) fail(`record: ${error.message}`);
  return id;
}

async function insertPart(workshopId, userId, recordId, row) {
  const { error } = await admin.from("parts").insert({
    id: randomUUID(),
    workshop_id: workshopId,
    created_by: userId,
    maintenance_record_id: recordId,
    ...row,
  });
  if (error) fail(`part: ${error.message}`);
}

async function insertLabor(workshopId, userId, recordId, row) {
  const { error } = await admin.from("labor_entries").insert({
    id: randomUUID(),
    workshop_id: workshopId,
    created_by: userId,
    maintenance_record_id: recordId,
    ...row,
  });
  if (error) fail(`labor: ${error.message}`);
}

async function uploadDemoPhoto(workshopId, userId, vehicleId, recordId, type, caption) {
  const fileName = `${randomUUID()}.jpg`;
  const path = `${workshopId}/vehicles/${vehicleId}/records/${recordId}/${type}/${fileName}`;
  const { error: upErr } = await admin.storage
    .from("workshop-media")
    .upload(path, TINY_JPEG, {
      contentType: "image/jpeg",
      upsert: true,
    });
  if (upErr) fail(`storage upload: ${upErr.message}`);

  const { error } = await admin.from("photos").insert({
    id: randomUUID(),
    workshop_id: workshopId,
    created_by: userId,
    maintenance_record_id: recordId,
    storage_path: path,
    photo_type: type,
    caption,
  });
  if (error) fail(`photo row: ${error.message}`);
}

async function main() {
  const userId = await findUserIdByEmail(email);
  if (!userId) {
    fail(
      `No auth user for ${email}. Create the account in the app (or Supabase Auth) first, then re-run.`,
    );
  }

  const { data: existingMembership } = await admin
    .from("workshop_members")
    .select("workshop_id")
    .eq("user_id", userId)
    .maybeSingle();
  const workshopIdForCount = existingMembership?.workshop_id;
  const { count, error: countErr } = workshopIdForCount
    ? await admin
        .from("customers")
        .select("id", { count: "exact", head: true })
        .eq("workshop_id", workshopIdForCount)
    : { count: 0, error: null };
  if (countErr) fail(countErr.message);
  if ((count ?? 0) > 0 && !force) {
    fail(
      `User ${email} already has ${count} customer(s). Use a fresh demo login, or pass --force to seed anyway (does not delete existing rows).`,
    );
  }

  console.log(`Seeding demo workshop for ${email} (${userId})…`);
  const workshopId = await ensureWorkshop(userId);

  const maria = await insertCustomer(workshopId, userId, {
    name: "María González",
    phone: "+58 412 555 0101",
    email: "maria.gonzalez@example.com",
    address: "Av. Libertador, Caracas",
    preferred_contact: "phone",
    notes: "Prefiere WhatsApp por la tarde.",
    status: "active",
  });

  const pedro = await insertCustomer(workshopId, userId, {
    name: "Pedro Ramírez",
    phone: null,
    email: "pedro.ramirez@example.com",
    address: "Valencia, Carabobo",
    preferred_contact: "email",
    notes: null,
    status: "active",
  });

  const corolla = await insertVehicle(workshopId, userId, maria, {
    make: "Toyota",
    model: "Corolla",
    year: 2015,
    current_km: 128_400,
    registration: "AB123CD",
    vin: null,
    color: "Blanco",
    fuel_type: "gasoline",
    transmission: "automatic",
    nickname: "El blanco",
    notes: null,
    status: "active",
    archived_via_customer: false,
  });

  const aveo = await insertVehicle(workshopId, userId, maria, {
    make: "Chevrolet",
    model: "Aveo",
    year: 2012,
    current_km: 96_200,
    registration: "XY987ZZ",
    color: "Gris",
    fuel_type: "gasoline",
    transmission: "manual",
    nickname: null,
    notes: "Trae el gato hidráulico en el baúl.",
    status: "active",
    archived_via_customer: false,
  });

  const ranger = await insertVehicle(workshopId, userId, pedro, {
    make: "Ford",
    model: "Ranger",
    year: 2018,
    current_km: 74_500,
    registration: "FG456HJ",
    color: "Azul",
    fuel_type: "diesel",
    transmission: "manual",
    nickname: "La camioneta",
    notes: null,
    status: "active",
    archived_via_customer: false,
  });

  const oilChange = await insertRecord(workshopId, userId, corolla, {
    title: "Cambio de aceite y filtro",
    description:
      "Aceite sintético 5W-30, filtro de aceite y revisión de niveles.",
    date: "2026-08-15",
    km: 128_000,
    status: "completed",
    owner_notes: "Próximo cambio a los 133000 km o en 6 meses.",
    internal_notes: "Usó filtro Mann.",
    next_service_date: "2026-09-20",
    next_service_km: 133_000,
  });

  await insertPart(workshopId, userId, oilChange, {
    name: "Filtro de aceite",
    part_number: "W712/95",
    brand: "Mann",
    quantity: "1",
    unit_cost_cents: 1200,
    markup_bps: 2500,
    delivery_cost_cents: 0,
    notes: null,
    sort_order: 0,
  });
  await insertPart(workshopId, userId, oilChange, {
    name: "Aceite 5W-30 (4L)",
    brand: "Mobil",
    quantity: "1",
    unit_cost_cents: 2800,
    markup_bps: 2500,
    delivery_cost_cents: 300,
    notes: null,
    sort_order: 1,
  });
  await insertLabor(workshopId, userId, oilChange, {
    description: "Cambio de aceite y filtro",
    duration_minutes: 45,
    hourly_rate_cents: 2500,
    notes: null,
    sort_order: 0,
  });
  await uploadDemoPhoto(
    workshopId,
    userId,
    corolla,
    oilChange,
    "before",
    "Nivel antes del cambio",
  );
  await uploadDemoPhoto(
    workshopId,
    userId,
    corolla,
    oilChange,
    "after",
    "Tapón y filtro nuevos",
  );

  await insertRecord(workshopId, userId, aveo, {
    title: "Revisión de frenos",
    description: "Pastillas delanteras gastadas; pendiente cotizar discos.",
    date: "2026-09-01",
    km: 96_200,
    status: "in_progress",
    owner_notes: null,
    internal_notes: "Esperando repuestos.",
    next_service_date: null,
    next_service_km: null,
  });

  await insertRecord(workshopId, userId, ranger, {
    title: "Diagnóstico de ruido en suspensión",
    description: "Cliente reporta golpeteo en pavimento irregular.",
    date: "2026-09-05",
    km: 74_500,
    status: "draft",
    owner_notes: null,
    internal_notes: "Pendiente levantar en el elevador.",
    next_service_date: null,
    next_service_km: null,
  });

  await insertRecord(workshopId, userId, ranger, {
    title: "Alineación cancelada",
    description: "Cliente no trajo el vehículo el día acordado.",
    date: "2026-07-20",
    km: 73_800,
    status: "cancelled",
    owner_notes: null,
    internal_notes: null,
    next_service_date: null,
    next_service_km: null,
  });

  console.log("Done.");
  console.log(
    JSON.stringify(
      {
        email,
        userId,
        workshopId,
        customerCount: 2,
        vehicleCount: 3,
        recordMix: "completed + in_progress + draft + cancelled",
        showcaseJobId: oilChange,
        ids: { maria, pedro, corolla, aveo, ranger },
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
