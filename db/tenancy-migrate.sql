-- Idempotent structural migrate: single-user (user_id) → workshop tenancy.
-- Safe to re-run. scripts/apply-tenancy-migrate.mjs skips when profiles is absent.

create extension if not exists pgcrypto;

do $$ begin
  create type public.workshop_member_role as enum ('owner', 'member');
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- New tables (if missing)
-- ---------------------------------------------------------------------------
create table if not exists public.workshops (
  id uuid primary key default gen_random_uuid(),
  name text,
  parts_markup_bps integer not null default 0,
  default_labor_rate_cents integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workshops_markup_non_negative check (parts_markup_bps >= 0),
  constraint workshops_labor_non_negative check (default_labor_rate_cents >= 0)
);

create table if not exists public.workshop_members (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.workshop_member_role not null default 'member',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists workshop_members_user_id_uidx
  on public.workshop_members (user_id);
create unique index if not exists workshop_members_workshop_user_uidx
  on public.workshop_members (workshop_id, user_id);
create index if not exists workshop_members_workshop_id_idx
  on public.workshop_members (workshop_id);

create table if not exists public.workshop_invites (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops (id) on delete cascade,
  token_hash text not null,
  created_by uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists workshop_invites_token_hash_uidx
  on public.workshop_invites (token_hash);
create index if not exists workshop_invites_workshop_id_idx
  on public.workshop_invites (workshop_id);

alter table public.profiles
  add column if not exists display_name text;

alter table public.profiles
  add column if not exists email text;

-- ---------------------------------------------------------------------------
-- Backfill workshops + owner membership from legacy profile economics
-- ---------------------------------------------------------------------------
do $$
declare
  has_workshop_name boolean;
  r record;
  new_workshop_id uuid;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'workshop_name'
  ) into has_workshop_name;

  if has_workshop_name then
    for r in
      select
        p.id as user_id,
        nullif(btrim(p.workshop_name), '') as workshop_name,
        coalesce(p.parts_markup_bps, 0) as parts_markup_bps,
        coalesce(p.default_labor_rate_cents, 0) as default_labor_rate_cents,
        p.created_at,
        p.updated_at
      from public.profiles p
      where not exists (
        select 1 from public.workshop_members wm where wm.user_id = p.id
      )
    loop
      insert into public.workshops (name, parts_markup_bps, default_labor_rate_cents, created_at, updated_at)
      values (r.workshop_name, r.parts_markup_bps, r.default_labor_rate_cents, r.created_at, r.updated_at)
      returning id into new_workshop_id;

      insert into public.workshop_members (workshop_id, user_id, role)
      values (new_workshop_id, r.user_id, 'owner'::public.workshop_member_role);
    end loop;
  else
    for r in
      select p.id as user_id
      from public.profiles p
      where not exists (
        select 1 from public.workshop_members wm where wm.user_id = p.id
      )
    loop
      insert into public.workshops (name, parts_markup_bps, default_labor_rate_cents)
      values (null, 0, 0)
      returning id into new_workshop_id;

      insert into public.workshop_members (workshop_id, user_id, role)
      values (new_workshop_id, r.user_id, 'owner'::public.workshop_member_role);
    end loop;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Domain tables: workshop_id + rename user_id → created_by
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
  tables text[] := array[
    'customers',
    'vehicles',
    'maintenance_records',
    'parts',
    'labor_entries',
    'photos',
    'vehicle_photos'
  ];
  has_user_id boolean;
  has_created_by boolean;
  has_workshop_id boolean;
begin
  foreach t in array tables
  loop
    select exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = t and column_name = 'user_id'
    ) into has_user_id;
    select exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = t and column_name = 'created_by'
    ) into has_created_by;
    select exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = t and column_name = 'workshop_id'
    ) into has_workshop_id;

    if not has_workshop_id then
      execute format(
        'alter table public.%I add column workshop_id uuid references public.workshops (id) on delete cascade',
        t
      );
    end if;

    if has_user_id then
      execute format(
        'update public.%I d set workshop_id = wm.workshop_id
         from public.workshop_members wm
         where d.workshop_id is null and wm.user_id = d.user_id',
        t
      );
    elsif has_created_by then
      execute format(
        'update public.%I d set workshop_id = wm.workshop_id
         from public.workshop_members wm
         where d.workshop_id is null and wm.user_id = d.created_by',
        t
      );
    end if;

    -- Drop leftover rows that cannot be attributed (should be none in prod)
    execute format('delete from public.%I where workshop_id is null', t);

    execute format('alter table public.%I alter column workshop_id set not null', t);

    if has_user_id and not has_created_by then
      execute format('alter table public.%I rename column user_id to created_by', t);
    end if;
  end loop;
end;
$$;

-- Indexes / unique constraints for workshop scope
create index if not exists customers_workshop_id_idx on public.customers (workshop_id);
create index if not exists customers_created_by_idx on public.customers (created_by);
create index if not exists vehicles_workshop_id_idx on public.vehicles (workshop_id);
create index if not exists vehicles_created_by_idx on public.vehicles (created_by);
create index if not exists maintenance_records_workshop_id_idx on public.maintenance_records (workshop_id);
create index if not exists maintenance_records_created_by_idx on public.maintenance_records (created_by);
create index if not exists parts_workshop_id_idx on public.parts (workshop_id);
create index if not exists parts_created_by_idx on public.parts (created_by);
create index if not exists labor_entries_workshop_id_idx on public.labor_entries (workshop_id);
create index if not exists labor_entries_created_by_idx on public.labor_entries (created_by);
create index if not exists photos_workshop_id_idx on public.photos (workshop_id);
create index if not exists photos_created_by_idx on public.photos (created_by);
create index if not exists vehicle_photos_workshop_id_idx on public.vehicle_photos (workshop_id);
create index if not exists vehicle_photos_created_by_idx on public.vehicle_photos (created_by);

drop index if exists public.vehicles_registration_per_user;
drop index if exists public.vehicles_vin_per_user;

create unique index if not exists vehicles_registration_per_workshop
  on public.vehicles (workshop_id, registration)
  where registration is not null and btrim(registration) <> '';

create unique index if not exists vehicles_vin_per_workshop
  on public.vehicles (workshop_id, vin)
  where vin is not null and btrim(vin) <> '';

-- Drop legacy profile economics after workshops are seeded
alter table public.profiles drop column if exists workshop_name;
alter table public.profiles drop column if exists parts_markup_bps;
alter table public.profiles drop column if exists default_labor_rate_cents;

-- Drop legacy owner-only RLS policies on domain tables (drizzle push recreates workshop policies)
do $$
declare
  r record;
begin
  for r in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and policyname in (
        'customers_own',
        'vehicles_own',
        'maintenance_records_own',
        'parts_own',
        'labor_entries_own',
        'photos_own',
        'vehicle_photos_own'
      )
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end;
$$;

-- Rewrite storage paths in DB from {userId}/… → {workshopId}/…
update public.vehicles v
set cover_image_path =
  wm.workshop_id::text || substr(v.cover_image_path, length(split_part(v.cover_image_path, '/', 1)) + 1)
from public.workshop_members wm
where v.cover_image_path is not null
  and v.cover_image_path like wm.user_id::text || '/%'
  and wm.user_id = v.created_by;

update public.photos p
set storage_path =
  wm.workshop_id::text || substr(p.storage_path, length(split_part(p.storage_path, '/', 1)) + 1)
from public.workshop_members wm
where p.storage_path like wm.user_id::text || '/%'
  and wm.user_id = p.created_by;

update public.vehicle_photos vp
set storage_path =
  wm.workshop_id::text || substr(vp.storage_path, length(split_part(vp.storage_path, '/', 1)) + 1)
from public.workshop_members wm
where vp.storage_path like wm.user_id::text || '/%'
  and wm.user_id = vp.created_by;
