-- Supabase extras that drizzle-kit push cannot manage (functions, auth triggers,
-- grants, storage). Idempotent — safe to re-run after every `npm run db:push`.

create extension if not exists pgcrypto with schema extensions;

-- updated_at touch
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles',
    'workshops',
    'workshop_members',
    'workshop_invites',
    'customers',
    'vehicles',
    'maintenance_records',
    'parts',
    'labor_entries',
    'labor_roles',
    'labor_assignments',
    'photos',
    'vehicle_photos'
  ]
  loop
    if to_regclass(format('public.%I', t)) is null then
      continue;
    end if;
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t
    );
  end loop;
end;
$$;

-- Membership helpers (storage RLS + invite accept)
create or replace function public.is_workshop_member(p_workshop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workshop_members wm
    where wm.workshop_id = p_workshop_id
      and wm.user_id = auth.uid()
  );
$$;

create or replace function public.is_workshop_owner(p_workshop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workshop_members wm
    where wm.workshop_id = p_workshop_id
      and wm.user_id = auth.uid()
      and wm.role = 'owner'
  );
$$;

-- ADR 0005: heal the administrator enum value if drizzle-kit push skipped it.
do $$
begin
  if exists (select 1 from pg_type where typname = 'workshop_member_role')
     and not exists (
       select 1
       from pg_enum e
       join pg_type t on t.oid = e.enumtypid
       where t.typname = 'workshop_member_role' and e.enumlabel = 'administrator'
     ) then
    execute 'alter type public.workshop_member_role add value ''administrator''';
  end if;
end;
$$;

-- Owner or administrator (ADR 0005). Compares as text: this file runs in one
-- transaction, and a freshly added enum value cannot be referenced as a literal.
create or replace function public.is_workshop_manager(p_workshop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workshop_members wm
    where wm.workshop_id = p_workshop_id
      and wm.user_id = auth.uid()
      and wm.role::text in ('owner', 'administrator')
  );
$$;

revoke all on function public.is_workshop_member(uuid) from public;
revoke all on function public.is_workshop_owner(uuid) from public;
revoke all on function public.is_workshop_manager(uuid) from public;
grant execute on function public.is_workshop_member(uuid) to authenticated;
grant execute on function public.is_workshop_owner(uuid) to authenticated;
grant execute on function public.is_workshop_manager(uuid) to authenticated;

-- Storage policy helper: anon cannot SELECT liquidations under RLS, so the
-- payment-proof insert policy must check status via SECURITY DEFINER.
create or replace function public.liquidation_accepts_anon_payment_proof(
  p_workshop_id uuid,
  p_liquidation_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.liquidations l
    where l.id = p_liquidation_id
      and l.workshop_id = p_workshop_id
      and l.status = 'waiting_on_payment'
  );
$$;

revoke all on function public.liquidation_accepts_anon_payment_proof(uuid, uuid) from public;
grant execute on function public.liquidation_accepts_anon_payment_proof(uuid, uuid) to anon, authenticated;

-- Repair RLS policies that used recursive workshop_members subqueries.
-- Safe to re-run; names match db/schema.ts.
do $$
begin
  -- profiles peer select
  drop policy if exists "profiles_workshop_peers_select" on public.profiles;
  create policy "profiles_workshop_peers_select"
    on public.profiles
    for select
    to authenticated
    using (
      id in (
        select wm.user_id from public.workshop_members wm
        where public.is_workshop_member(wm.workshop_id)
      )
    );

  -- workshops
  drop policy if exists "workshops_member_select" on public.workshops;
  create policy "workshops_member_select"
    on public.workshops
    for select
    to authenticated
    using (public.is_workshop_member(id));

  drop policy if exists "workshops_owner_update" on public.workshops;
  create policy "workshops_owner_update"
    on public.workshops
    for update
    to authenticated
    using (public.is_workshop_owner(id))
    with check (public.is_workshop_owner(id));

  drop policy if exists "workshops_no_direct_insert" on public.workshops;
  create policy "workshops_no_direct_insert"
    on public.workshops
    for insert
    to authenticated
    with check (false);

  -- workshop_members (critical: own row must be visible without recursion)
  drop policy if exists "workshop_members_select" on public.workshop_members;
  create policy "workshop_members_select"
    on public.workshop_members
    for select
    to authenticated
    using (
      user_id = auth.uid()
      or public.is_workshop_member(workshop_id)
    );

  drop policy if exists "workshop_members_no_direct_write" on public.workshop_members;
  create policy "workshop_members_no_direct_write"
    on public.workshop_members
    for insert
    to authenticated
    with check (false);

  -- workshop_invites
  drop policy if exists "workshop_invites_owner_all" on public.workshop_invites;
  create policy "workshop_invites_owner_all"
    on public.workshop_invites
    for all
    to authenticated
    using (public.is_workshop_owner(workshop_id))
    with check (public.is_workshop_owner(workshop_id));

  -- Economics: payment methods — same FOR ALL owner pattern as invites.
  if to_regclass('public.workshop_payment_methods') is not null then
    alter table public.workshop_payment_methods enable row level security;

    drop policy if exists "workshop_payment_methods_owner_select" on public.workshop_payment_methods;
    drop policy if exists "workshop_payment_methods_owner_insert" on public.workshop_payment_methods;
    drop policy if exists "workshop_payment_methods_owner_update" on public.workshop_payment_methods;
    drop policy if exists "workshop_payment_methods_owner_delete" on public.workshop_payment_methods;
    drop policy if exists "workshop_payment_methods_owner_all" on public.workshop_payment_methods;

    create policy "workshop_payment_methods_owner_all"
      on public.workshop_payment_methods
      for all
      to authenticated
      using (public.is_workshop_owner(workshop_id))
      with check (public.is_workshop_owner(workshop_id));

    -- Administrators read the owner's payout destinations for nómina.
    drop policy if exists "workshop_payment_methods_manager_select" on public.workshop_payment_methods;
    create policy "workshop_payment_methods_manager_select"
      on public.workshop_payment_methods
      for select
      to authenticated
      using (public.is_workshop_manager(workshop_id));

    grant select, insert, update, delete on table public.workshop_payment_methods to authenticated;
  end if;

  -- Economics: liquidations — manager writes (public access via RPCs below).
  if to_regclass('public.liquidations') is not null then
    alter table public.liquidations enable row level security;

    drop policy if exists "liquidations_owner_select" on public.liquidations;
    drop policy if exists "liquidations_owner_insert" on public.liquidations;
    drop policy if exists "liquidations_owner_update" on public.liquidations;
    drop policy if exists "liquidations_owner_delete" on public.liquidations;
    drop policy if exists "liquidations_owner_all" on public.liquidations;
    drop policy if exists "liquidations_manager_insert" on public.liquidations;
    drop policy if exists "liquidations_manager_update" on public.liquidations;
    drop policy if exists "liquidations_manager_delete" on public.liquidations;

    drop policy if exists "liquidations_member_select" on public.liquidations;
    create policy "liquidations_member_select"
      on public.liquidations
      for select
      to authenticated
      using (public.is_workshop_member(workshop_id));

    create policy "liquidations_manager_insert"
      on public.liquidations
      for insert
      to authenticated
      with check (public.is_workshop_manager(workshop_id) and created_by = auth.uid());

    create policy "liquidations_manager_update"
      on public.liquidations
      for update
      to authenticated
      using (public.is_workshop_manager(workshop_id))
      with check (public.is_workshop_manager(workshop_id));

    create policy "liquidations_manager_delete"
      on public.liquidations
      for delete
      to authenticated
      using (public.is_workshop_manager(workshop_id));

    grant select, insert, update, delete on table public.liquidations to authenticated;
  end if;

  -- Economics: liquidatable units — members sync from job edits.
  if to_regclass('public.liquidatable_units') is not null then
    alter table public.liquidatable_units enable row level security;

    drop policy if exists "liquidatable_units_workshop_select" on public.liquidatable_units;
    drop policy if exists "liquidatable_units_workshop_insert" on public.liquidatable_units;
    drop policy if exists "liquidatable_units_workshop_update" on public.liquidatable_units;
    drop policy if exists "liquidatable_units_workshop_delete" on public.liquidatable_units;
    drop policy if exists "liquidatable_units_workshop_all" on public.liquidatable_units;

    create policy "liquidatable_units_workshop_select"
      on public.liquidatable_units
      for select
      to authenticated
      using (public.is_workshop_member(workshop_id));

    create policy "liquidatable_units_workshop_insert"
      on public.liquidatable_units
      for insert
      to authenticated
      with check (public.is_workshop_member(workshop_id) and created_by = auth.uid());

    create policy "liquidatable_units_workshop_update"
      on public.liquidatable_units
      for update
      to authenticated
      using (public.is_workshop_member(workshop_id))
      with check (public.is_workshop_member(workshop_id));

    create policy "liquidatable_units_workshop_delete"
      on public.liquidatable_units
      for delete
      to authenticated
      using (public.is_workshop_member(workshop_id));

    grant select, insert, update, delete on table public.liquidatable_units to authenticated;
  end if;

  -- Economics: Caja ledger — managers (ADR 0005 / 0009); utilidad retiro owner only.
  if to_regclass('public.caja_movements') is not null then
    alter table public.caja_movements enable row level security;

    drop policy if exists "caja_movements_owner_select" on public.caja_movements;
    drop policy if exists "caja_movements_owner_insert" on public.caja_movements;
    drop policy if exists "caja_movements_owner_update" on public.caja_movements;
    drop policy if exists "caja_movements_owner_delete" on public.caja_movements;
    drop policy if exists "caja_movements_owner_all" on public.caja_movements;
    drop policy if exists "caja_movements_manager_all" on public.caja_movements;

    create policy "caja_movements_manager_all"
      on public.caja_movements
      for all
      to authenticated
      using (public.is_workshop_manager(workshop_id))
      with check (
        public.is_workshop_manager(workshop_id)
        and (kind <> 'utilidad_retiro' or public.is_workshop_owner(workshop_id))
      );

    grant select, insert, update, delete on table public.caja_movements to authenticated;
  end if;

  -- Economics: member outbound destinations — managers (ADR 0005 / 0009 / #177).
  if to_regclass('public.member_payment_methods') is not null then
    alter table public.member_payment_methods enable row level security;

    drop policy if exists "member_payment_methods_owner_all" on public.member_payment_methods;
    drop policy if exists "member_payment_methods_manager_all" on public.member_payment_methods;

    create policy "member_payment_methods_manager_all"
      on public.member_payment_methods
      for all
      to authenticated
      using (public.is_workshop_manager(workshop_id))
      with check (public.is_workshop_manager(workshop_id));

    grant select, insert, update, delete on table public.member_payment_methods to authenticated;
  end if;

  -- Economics: service providers — managers (ADR 0005 / 0009 / #177).
  if to_regclass('public.service_providers') is not null then
    alter table public.service_providers enable row level security;

    drop policy if exists "service_providers_owner_all" on public.service_providers;
    drop policy if exists "service_providers_manager_all" on public.service_providers;

    create policy "service_providers_manager_all"
      on public.service_providers
      for all
      to authenticated
      using (public.is_workshop_manager(workshop_id))
      with check (public.is_workshop_manager(workshop_id));

    grant select, insert, update, delete on table public.service_providers to authenticated;
  end if;

  -- Economics: provider destinations — managers (ADR 0005 / 0009 / #177).
  if to_regclass('public.provider_payment_methods') is not null then
    alter table public.provider_payment_methods enable row level security;

    drop policy if exists "provider_payment_methods_owner_all" on public.provider_payment_methods;
    drop policy if exists "provider_payment_methods_manager_all" on public.provider_payment_methods;

    create policy "provider_payment_methods_manager_all"
      on public.provider_payment_methods
      for all
      to authenticated
      using (public.is_workshop_manager(workshop_id))
      with check (public.is_workshop_manager(workshop_id));

    grant select, insert, update, delete on table public.provider_payment_methods to authenticated;
  end if;

  -- Economics: payable owe lines — managers all; members read own assigned/paid (ADR 0005 / 0009 / #178).
  if to_regclass('public.payable_owe_lines') is not null then
    -- Heal enums drizzle-kit push may leave stale on existing types.
    if exists (select 1 from pg_type where typname = 'payable_owe_kind')
       and not exists (
         select 1
         from pg_enum e
         join pg_type t on t.oid = e.enumtypid
         where t.typname = 'payable_owe_kind' and e.enumlabel = 'part_base'
       ) then
      execute 'alter type public.payable_owe_kind add value ''part_base''';
    end if;

    if exists (select 1 from pg_type where typname = 'payable_owe_status')
       and not exists (
         select 1
         from pg_enum e
         join pg_type t on t.oid = e.enumtypid
         where t.typname = 'payable_owe_status' and e.enumlabel = 'shop'
       ) then
      execute 'alter type public.payable_owe_status add value ''shop''';
    end if;

    -- Unique index must cover part_base shop lines too.
    drop index if exists public.payable_owe_lines_part_unit_uidx;
    create unique index payable_owe_lines_part_unit_uidx
      on public.payable_owe_lines (liquidatable_unit_id)
      where kind in ('part_markup', 'part_delivery', 'part_base');

    -- Checks must allow status=shop for part_base.
    alter table public.payable_owe_lines
      drop constraint if exists payable_owe_lines_kind_shape;
    alter table public.payable_owe_lines
      add constraint payable_owe_lines_kind_shape check (
        (kind = 'labor' and labor_assignment_id is not null)
        or (
          kind in ('part_markup', 'part_delivery', 'part_base')
          and labor_assignment_id is null
        )
      );

    alter table public.payable_owe_lines
      drop constraint if exists payable_owe_lines_status_assignee;
    alter table public.payable_owe_lines
      add constraint payable_owe_lines_status_assignee check (
        (
          status = 'shop'
          and kind = 'part_base'
          and assignee_kind is null
          and member_user_id is null
          and provider_id is null
          and paid_at is null
          and caja_movement_id is null
        )
        or (
          status = 'free'
          and kind <> 'part_base'
          and assignee_kind is null
          and member_user_id is null
          and provider_id is null
          and paid_at is null
          and caja_movement_id is null
        )
        or (
          status = 'assigned'
          and kind <> 'part_base'
          and (
            (
              assignee_kind = 'member'
              and member_user_id is not null
              and provider_id is null
            )
            or (
              assignee_kind = 'provider'
              and provider_id is not null
              and member_user_id is null
            )
          )
          and paid_at is null
          and caja_movement_id is null
        )
        or (
          status = 'paid'
          and kind <> 'part_base'
          and (
            (
              assignee_kind = 'member'
              and member_user_id is not null
              and provider_id is null
            )
            or (
              assignee_kind = 'provider'
              and provider_id is not null
              and member_user_id is null
            )
          )
          and paid_at is not null
          and paid_by is not null
          and caja_movement_id is not null
          and payment_destination_source is not null
          and payment_destination_id is not null
          and payment_destination_kind is not null
        )
      );

    alter table public.payable_owe_lines enable row level security;

    drop policy if exists "payable_owe_lines_owner_all" on public.payable_owe_lines;
    drop policy if exists "payable_owe_lines_manager_all" on public.payable_owe_lines;
    drop policy if exists "payable_owe_lines_member_select" on public.payable_owe_lines;

    create policy "payable_owe_lines_manager_all"
      on public.payable_owe_lines
      for all
      to authenticated
      using (public.is_workshop_manager(workshop_id))
      with check (public.is_workshop_manager(workshop_id));

    create policy "payable_owe_lines_member_select"
      on public.payable_owe_lines
      for select
      to authenticated
      using (
        member_user_id = auth.uid()
        and public.is_workshop_member(workshop_id)
      );

    grant select, insert, update, delete on table public.payable_owe_lines to authenticated;
  end if;
end;
$$;

do $$
declare
  t text;
  tables text[] := array[
    'customers',
    'vehicles',
    'maintenance_records',
    'parts',
    'labor_entries',
    'labor_assignments',
    'photos',
    'vehicle_photos'
  ];
begin
  foreach t in array tables
  loop
    if to_regclass(format('public.%I', t)) is null then
      continue;
    end if;

    execute format('drop policy if exists %I on public.%I', t || '_workshop_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_workshop_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_workshop_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_workshop_delete', t);
    -- legacy combined name if present
    execute format('drop policy if exists %I on public.%I', t || '_workshop', t);

    execute format(
      'create policy %I on public.%I for select to authenticated using (public.is_workshop_member(workshop_id))',
      t || '_workshop_select', t
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.is_workshop_member(workshop_id) and created_by = auth.uid())',
      t || '_workshop_insert', t
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.is_workshop_member(workshop_id)) with check (public.is_workshop_member(workshop_id))',
      t || '_workshop_update', t
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.is_workshop_member(workshop_id))',
      t || '_workshop_delete', t
    );
  end loop;
end;
$$;

-- Labor roles catalog: workshop configuration — members read, owner writes (ADR 0005).
do $$
begin
  if to_regclass('public.labor_roles') is null then
    return;
  end if;

  alter table public.labor_roles enable row level security;

  drop policy if exists "labor_roles_workshop" on public.labor_roles;
  drop policy if exists "labor_roles_workshop_select" on public.labor_roles;
  drop policy if exists "labor_roles_workshop_insert" on public.labor_roles;
  drop policy if exists "labor_roles_workshop_update" on public.labor_roles;
  drop policy if exists "labor_roles_workshop_delete" on public.labor_roles;
  drop policy if exists "labor_roles_owner_insert" on public.labor_roles;
  drop policy if exists "labor_roles_owner_update" on public.labor_roles;
  drop policy if exists "labor_roles_owner_delete" on public.labor_roles;

  create policy "labor_roles_workshop_select"
    on public.labor_roles
    for select
    to authenticated
    using (public.is_workshop_member(workshop_id));

  create policy "labor_roles_owner_insert"
    on public.labor_roles
    for insert
    to authenticated
    with check (public.is_workshop_owner(workshop_id) and created_by = auth.uid());

  create policy "labor_roles_owner_update"
    on public.labor_roles
    for update
    to authenticated
    using (public.is_workshop_owner(workshop_id))
    with check (public.is_workshop_owner(workshop_id));

  create policy "labor_roles_owner_delete"
    on public.labor_roles
    for delete
    to authenticated
    using (public.is_workshop_owner(workshop_id));
end;
$$;

-- Owner-only role changer (ADR 0005): member <-> administrator. Never touches
-- the owner row and never grants owner. Text comparisons avoid referencing a
-- freshly added enum value in the same transaction.
create or replace function public.set_workshop_member_role(
  p_user_id uuid,
  p_role text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_workshop uuid;
  target_role text;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;

  if p_role is null or p_role not in ('member', 'administrator') then
    raise exception 'invalid_role';
  end if;

  select wm.workshop_id into caller_workshop
  from public.workshop_members wm
  where wm.user_id = auth.uid()
    and wm.role::text = 'owner';

  if caller_workshop is null then
    raise exception 'forbidden';
  end if;

  select wm.role::text into target_role
  from public.workshop_members wm
  where wm.workshop_id = caller_workshop
    and wm.user_id = p_user_id
  for update;

  if target_role is null then
    raise exception 'member_not_found';
  end if;

  if target_role = 'owner' then
    raise exception 'cannot_change_owner';
  end if;

  update public.workshop_members
  set role = p_role::public.workshop_member_role
  where workshop_id = caller_workshop
    and user_id = p_user_id;
end;
$$;

revoke all on function public.set_workshop_member_role(uuid, text) from public;
grant execute on function public.set_workshop_member_role(uuid, text) to authenticated;

-- Seed profile (+ workshop/owner for non-invite signup) from auth metadata.
-- Keys must stay in sync with signupProfileMetadataKeys in db/schema.ts.
create or replace function public.hash_invite_token(p_token text)
returns text
language plpgsql
immutable
set search_path = public, extensions
as $$
begin
  if p_token is null or btrim(p_token) = '' then
    return null;
  end if;
  -- Match Node: createHash('sha256').update(token.trim(), 'utf8').digest('hex')
  return encode(digest(convert_to(btrim(p_token), 'UTF8'), 'sha256'), 'hex');
end;
$$;

create or replace function public.accept_workshop_invite_for_user(
  p_token text,
  p_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  invite_row public.workshop_invites%rowtype;
  candidates text[];
  candidate text;
begin
  if p_user_id is null then
    raise exception 'not_authenticated';
  end if;

  if p_token is null or btrim(p_token) = '' then
    raise exception 'invalid_invite';
  end if;

  -- Try several digests so Node-created hashes still match under pgcrypto.
  candidates := array[
    public.hash_invite_token(p_token),
    encode(digest(convert_to(btrim(p_token), 'UTF8'), 'sha256'), 'hex'),
    encode(digest(btrim(p_token), 'sha256'), 'hex')
  ];

  foreach candidate in array candidates
  loop
    if candidate is null then
      continue;
    end if;
    select * into invite_row
    from public.workshop_invites wi
    where wi.token_hash = candidate
    for update;
    exit when found;
  end loop;

  if invite_row.id is null then
    raise exception 'invalid_invite';
  end if;

  if invite_row.revoked_at is not null then
    raise exception 'invite_revoked';
  end if;

  if invite_row.expires_at <= now() then
    raise exception 'invite_expired';
  end if;

  if exists (
    select 1 from public.workshop_members wm where wm.user_id = p_user_id
  ) then
    raise exception 'already_membered';
  end if;

  insert into public.workshop_members (workshop_id, user_id, role)
  values (invite_row.workshop_id, p_user_id, 'member');

  return invite_row.workshop_id;
end;
$$;

-- Prefer this from the app: same SHA-256 hex Node stores at invite create.
create or replace function public.accept_workshop_invite_by_hash(
  p_token_hash text
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  invite_row public.workshop_invites%rowtype;
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;

  if p_token_hash is null or btrim(p_token_hash) = '' then
    raise exception 'invalid_invite';
  end if;

  select * into invite_row
  from public.workshop_invites wi
  where wi.token_hash = lower(btrim(p_token_hash))
  for update;

  if not found then
    raise exception 'invalid_invite';
  end if;

  if invite_row.revoked_at is not null then
    raise exception 'invite_revoked';
  end if;

  if invite_row.expires_at <= now() then
    raise exception 'invite_expired';
  end if;

  if exists (
    select 1 from public.workshop_members wm where wm.user_id = uid
  ) then
    raise exception 'already_membered';
  end if;

  insert into public.workshop_members (workshop_id, user_id, role)
  values (invite_row.workshop_id, uid, 'member');

  return invite_row.workshop_id;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  display_name text := nullif(btrim(meta->>'display_name'), '');
  workshop_name text := nullif(btrim(meta->>'workshop_name'), '');
  invite_token text := nullif(btrim(meta->>'invite_token'), '');
  parts_markup_bps integer := 0;
  default_labor_rate_cents integer := 0;
  new_workshop_id uuid;
begin
  begin
    parts_markup_bps := (meta->>'parts_markup_bps')::integer;
  exception
    when others then
      parts_markup_bps := 0;
  end;

  begin
    default_labor_rate_cents := (meta->>'default_labor_rate_cents')::integer;
  exception
    when others then
      default_labor_rate_cents := 0;
  end;

  if parts_markup_bps is null or parts_markup_bps < 0 then
    parts_markup_bps := 0;
  elsif parts_markup_bps > 100000 then
    parts_markup_bps := 100000;
  end if;

  if default_labor_rate_cents is null or default_labor_rate_cents < 0 then
    default_labor_rate_cents := 0;
  end if;

  insert into public.profiles (id, display_name, email)
  values (new.id, display_name, new.email)
  on conflict (id) do nothing;

  -- Invite signup: attach membership here (auth.uid() is null in this trigger).
  if invite_token is not null then
    begin
      perform public.accept_workshop_invite_for_user(invite_token, new.id);
    exception
      when others then
        -- Leave profile without membership; client accept / sign-in can retry.
        raise warning 'invite accept on signup failed for %: %', new.id, sqlerrm;
    end;
    return new;
  end if;

  -- Solo signup: create workshop + owner membership.
  if not exists (
    select 1 from public.workshop_members wm where wm.user_id = new.id
  ) then
    insert into public.workshops (name, parts_markup_bps, default_labor_rate_cents)
    values (workshop_name, parts_markup_bps, default_labor_rate_cents)
    returning id into new_workshop_id;

    insert into public.workshop_members (workshop_id, user_id, role)
    values (new_workshop_id, new.id, 'owner');
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accept a multi-use invite (hashed token). Returns workshop_id or raises.
create or replace function public.accept_workshop_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  return public.accept_workshop_invite_for_user(p_token, auth.uid());
end;
$$;

revoke all on function public.hash_invite_token(text) from public;
revoke all on function public.accept_workshop_invite_for_user(text, uuid) from public;
revoke all on function public.accept_workshop_invite(text) from public;
revoke all on function public.accept_workshop_invite_by_hash(text) from public;
grant execute on function public.accept_workshop_invite(text) to authenticated;
grant execute on function public.accept_workshop_invite_by_hash(text) to authenticated;

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.workshops,
  public.workshop_members,
  public.workshop_invites,
  public.customers,
  public.vehicles,
  public.maintenance_records,
  public.parts,
  public.labor_entries,
  public.labor_roles,
  public.labor_assignments,
  public.photos,
  public.vehicle_photos
  to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'workshop-media',
  'workshop-media',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "workshop_media_own" on storage.objects;

create policy "workshop_media_own"
  on storage.objects
  for all
  to authenticated
  using (
    bucket_id = 'workshop-media'
    and public.is_workshop_member(nullif(split_part(name, '/', 1), '')::uuid)
  )
  with check (
    bucket_id = 'workshop-media'
    and public.is_workshop_member(nullif(split_part(name, '/', 1), '')::uuid)
  );

-- Public liquidación payment screenshot: anon may upload only while the order
-- is waiting_on_payment, under the expected workshop/liquidation path.
-- Status check goes through SECURITY DEFINER — direct EXISTS on liquidations
-- always fails for anon because table RLS has no anon SELECT policy.
drop policy if exists "liquidation_payment_proof_anon_insert" on storage.objects;

create policy "liquidation_payment_proof_anon_insert"
  on storage.objects
  for insert
  to anon
  with check (
    bucket_id = 'workshop-media'
    and split_part(name, '/', 2) = 'liquidations'
    and split_part(name, '/', 4) = 'payment-proof'
    and name ~* '^[0-9a-f-]{36}/liquidations/[0-9a-f-]{36}/payment-proof/[0-9a-f-]{36}\.jpg$'
    and public.liquidation_accepts_anon_payment_proof(
      nullif(split_part(name, '/', 1), '')::uuid,
      nullif(split_part(name, '/', 3), '')::uuid
    )
  );

-- Public client job share: look up one job by unguessable share_token.
create or replace function public.get_shared_job(p_share_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if p_share_token is null then
    return null;
  end if;

  select jsonb_build_object(
    'id', mr.id,
    'share_token', mr.share_token,
    'title', mr.title,
    'description', mr.description,
    'date', mr.date,
    'km', mr.km,
    'status', mr.status,
    'owner_notes', mr.owner_notes,
    'workshop_name', w.name,
    'vehicle_label', case
      when v.id is null then null
      when v.nickname is not null and btrim(v.nickname) <> '' then
        v.nickname || ' · ' || v.year::text || ' ' || v.make || ' ' || v.model
      else
        v.year::text || ' ' || v.make || ' ' || v.model
    end,
    'customer_name', c.name,
    'parts', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'name', p.name,
          'brand', p.brand,
          'part_number', p.part_number,
          'quantity', p.quantity,
          'unit_cost_cents', p.unit_cost_cents,
          'markup_bps', p.markup_bps,
          'delivery_cost_cents', p.delivery_cost_cents,
          'notes', p.notes
        )
        order by p.sort_order, p.created_at
      )
      from public.parts p
      where p.maintenance_record_id = mr.id
    ), '[]'::jsonb),
    'labor', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'description', l.description,
          'duration_minutes', l.duration_minutes,
          'hourly_rate_cents', l.hourly_rate_cents
        )
        order by l.sort_order, l.created_at
      )
      from public.labor_entries l
      where l.maintenance_record_id = mr.id
    ), '[]'::jsonb)
  )
  into result
  from public.maintenance_records mr
  join public.workshops w on w.id = mr.workshop_id
  left join public.vehicles v on v.id = mr.vehicle_id
  left join public.customers c on c.id = v.customer_id
  where mr.share_token = p_share_token;

  return result;
end;
$$;

revoke all on function public.get_shared_job(uuid) from public;
grant execute on function public.get_shared_job(uuid) to anon, authenticated;

-- Public liquidation payment page: load by share_token.
create or replace function public.get_shared_liquidation(p_share_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if p_share_token is null then
    return null;
  end if;

  select jsonb_build_object(
    'id', l.id,
    'share_token', l.share_token,
    'status', l.status,
    'workshop_id', l.workshop_id,
    'workshop_name', w.name,
    'customer_name', c.name,
    'client_payment_method_kind', l.client_payment_method_kind,
    'client_payment_reference', l.client_payment_reference,
    'has_payment_proof', l.client_payment_proof_path is not null,
    'client_submitted_at', l.client_submitted_at,
    'confirmed_at', l.confirmed_at,
    'total_cents', l.total_cents,
    'units', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', u.id,
          'kind', u.kind,
          'label', u.label,
          'amount_cents', u.amount_cents,
          'status', u.status,
          'job_title', mr.title,
          'part_id', u.part_id,
          'labor_entry_id', u.labor_entry_id,
          'brand', p.brand,
          'notes', p.notes
        )
        order by u.created_at
      )
      from public.liquidatable_units u
      join public.maintenance_records mr on mr.id = u.maintenance_record_id
      left join public.parts p on p.id = u.part_id
      where u.liquidation_id = l.id
        and u.status in ('attached', 'liquidated')
    ), '[]'::jsonb),
    'payment_methods', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', pm.id,
          'kind', pm.kind,
          'banco', pm.banco,
          'telefono', pm.telefono,
          'cedula', pm.cedula,
          'numero_cuenta', pm.numero_cuenta,
          'email', pm.email,
          'binance_id', pm.binance_id
        )
        order by pm.kind
      )
      from public.workshop_payment_methods pm
      where pm.workshop_id = l.workshop_id
        and pm.enabled = true
    ), '[]'::jsonb)
  )
  into result
  from public.liquidations l
  join public.workshops w on w.id = l.workshop_id
  join public.customers c on c.id = l.customer_id
  where l.share_token = p_share_token;

  return result;
end;
$$;

revoke all on function public.get_shared_liquidation(uuid) from public;
grant execute on function public.get_shared_liquidation(uuid) to anon, authenticated;

-- Public client payment claim: waiting_on_payment → in_review.
-- Payment screenshot path is required for every method (including efectivo).
drop function if exists public.submit_liquidation_payment(uuid, uuid, text);

create or replace function public.submit_liquidation_payment(
  p_share_token uuid,
  p_payment_method_id uuid,
  p_payment_reference text,
  p_payment_proof_path text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  liq public.liquidations%rowtype;
  method_kind public.payment_method_kind;
  ref_text text;
  proof_path text;
  expected_prefix text;
begin
  if p_share_token is null or p_payment_method_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  ref_text := nullif(btrim(coalesce(p_payment_reference, '')), '');
  proof_path := nullif(btrim(coalesce(p_payment_proof_path, '')), '');

  select * into liq
  from public.liquidations
  where share_token = p_share_token
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if liq.status <> 'waiting_on_payment' then
    return jsonb_build_object('ok', false, 'error', 'not_accepting');
  end if;

  select kind into method_kind
  from public.workshop_payment_methods
  where id = p_payment_method_id
    and workshop_id = liq.workshop_id
    and enabled = true;

  if method_kind is null then
    return jsonb_build_object('ok', false, 'error', 'method');
  end if;

  if method_kind <> 'efectivo' and ref_text is null then
    return jsonb_build_object('ok', false, 'error', 'reference');
  end if;

  if proof_path is null then
    return jsonb_build_object('ok', false, 'error', 'proof');
  end if;

  expected_prefix := liq.workshop_id::text || '/liquidations/' || liq.id::text || '/payment-proof/';
  if proof_path !~* ('^' || expected_prefix || '[0-9a-f-]{36}\.jpg$') then
    return jsonb_build_object('ok', false, 'error', 'proof');
  end if;

  update public.liquidations
  set
    status = 'in_review',
    client_payment_method_id = p_payment_method_id,
    client_payment_method_kind = method_kind,
    client_payment_reference = ref_text,
    client_payment_proof_path = proof_path,
    client_submitted_at = now(),
    updated_at = now()
  where id = liq.id;

  return jsonb_build_object('ok', true, 'status', 'in_review');
end;
$$;

revoke all on function public.submit_liquidation_payment(uuid, uuid, text, text) from public;
grant execute on function public.submit_liquidation_payment(uuid, uuid, text, text) to anon, authenticated;

-- Payment plan installment proof: anon upload while installment is waiting.
create or replace function public.installment_accepts_anon_payment_proof(
  p_workshop_id uuid,
  p_liquidation_id uuid,
  p_installment_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.liquidation_installments i
    join public.liquidation_payment_plans p on p.id = i.plan_id
    join public.liquidations l on l.id = i.liquidation_id
    where i.id = p_installment_id
      and i.liquidation_id = p_liquidation_id
      and i.workshop_id = p_workshop_id
      and i.status = 'waiting_on_payment'
      and p.status = 'active'
      and l.status = 'waiting_on_payment'
  );
$$;

revoke all on function public.installment_accepts_anon_payment_proof(uuid, uuid, uuid) from public;
grant execute on function public.installment_accepts_anon_payment_proof(uuid, uuid, uuid) to anon, authenticated;

drop policy if exists "installment_payment_proof_anon_insert" on storage.objects;

create policy "installment_payment_proof_anon_insert"
  on storage.objects
  for insert
  to anon
  with check (
    bucket_id = 'workshop-media'
    and split_part(name, '/', 2) = 'liquidations'
    and split_part(name, '/', 4) = 'installments'
    and split_part(name, '/', 6) = 'payment-proof'
    and name ~* '^[0-9a-f-]{36}/liquidations/[0-9a-f-]{36}/installments/[0-9a-f-]{36}/payment-proof/[0-9a-f-]{36}\.jpg$'
    and public.installment_accepts_anon_payment_proof(
      nullif(split_part(name, '/', 1), '')::uuid,
      nullif(split_part(name, '/', 3), '')::uuid,
      nullif(split_part(name, '/', 5), '')::uuid
    )
  );

-- Extend public liquidación payload with optional payment-plan summary (#191).
create or replace function public.get_shared_liquidation(p_share_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if p_share_token is null then
    return null;
  end if;

  select jsonb_build_object(
    'id', l.id,
    'share_token', l.share_token,
    'status', l.status,
    'workshop_id', l.workshop_id,
    'workshop_name', w.name,
    'customer_name', c.name,
    'client_payment_method_kind', l.client_payment_method_kind,
    'client_payment_reference', l.client_payment_reference,
    'has_payment_proof', l.client_payment_proof_path is not null,
    'client_submitted_at', l.client_submitted_at,
    'confirmed_at', l.confirmed_at,
    'total_cents', l.total_cents,
    'units', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', u.id,
          'kind', u.kind,
          'label', u.label,
          'amount_cents', u.amount_cents,
          'status', u.status,
          'job_title', mr.title,
          'part_id', u.part_id,
          'labor_entry_id', u.labor_entry_id,
          'brand', p.brand,
          'notes', p.notes
        )
        order by u.created_at
      )
      from public.liquidatable_units u
      join public.maintenance_records mr on mr.id = u.maintenance_record_id
      left join public.parts p on p.id = u.part_id
      where u.liquidation_id = l.id
        and u.status in ('attached', 'liquidated')
    ), '[]'::jsonb),
    'payment_methods', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', pm.id,
          'kind', pm.kind,
          'banco', pm.banco,
          'telefono', pm.telefono,
          'cedula', pm.cedula,
          'numero_cuenta', pm.numero_cuenta,
          'email', pm.email,
          'binance_id', pm.binance_id
        )
        order by pm.kind
      )
      from public.workshop_payment_methods pm
      where pm.workshop_id = l.workshop_id
        and pm.enabled = true
    ), '[]'::jsonb),
    'payment_plan', (
      select jsonb_build_object(
        'id', plan.id,
        'status', plan.status,
        'order_total_cents', plan.order_total_cents,
        'paid_to_date_cents', coalesce((
          select sum(coalesce(i.paid_amount_cents, i.amount_cents))
          from public.liquidation_installments i
          where i.plan_id = plan.id
            and i.status = 'paid'
        ), 0),
        'remaining_cents', greatest(
          0,
          plan.order_total_cents - coalesce((
            select sum(coalesce(i.paid_amount_cents, i.amount_cents))
            from public.liquidation_installments i
            where i.plan_id = plan.id
              and i.status = 'paid'
          ), 0)
        ),
        'next_due_on', (
          select i.due_on
          from public.liquidation_installments i
          where i.plan_id = plan.id
            and i.status in ('waiting_on_payment', 'in_review')
          order by i.seq
          limit 1
        ),
        'installments', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'id', i.id,
              'seq', i.seq,
              'due_on', i.due_on,
              'percent_bps', i.percent_bps,
              'amount_cents', i.amount_cents,
              'status', i.status,
              'client_payment_reference', i.client_payment_reference,
              'paid_at', i.paid_at
            )
            order by i.seq
          )
          from public.liquidation_installments i
          where i.plan_id = plan.id
        ), '[]'::jsonb)
      )
      from public.liquidation_payment_plans plan
      where plan.liquidation_id = l.id
    )
  )
  into result
  from public.liquidations l
  join public.workshops w on w.id = l.workshop_id
  join public.customers c on c.id = l.customer_id
  where l.share_token = p_share_token;

  return result;
end;
$$;

revoke all on function public.get_shared_liquidation(uuid) from public;
grant execute on function public.get_shared_liquidation(uuid) to anon, authenticated;

create or replace function public.get_shared_liquidation_installment(p_share_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if p_share_token is null then
    return null;
  end if;

  select jsonb_build_object(
    'id', i.id,
    'share_token', i.share_token,
    'status', i.status,
    'seq', i.seq,
    'due_on', i.due_on,
    'percent_bps', i.percent_bps,
    'amount_cents', i.amount_cents,
    'liquidation_id', l.id,
    'liquidation_share_token', l.share_token,
    'liquidation_status', l.status,
    'workshop_id', i.workshop_id,
    'workshop_name', w.name,
    'customer_name', c.name,
    'order_total_cents', plan.order_total_cents,
    'paid_to_date_cents', coalesce((
      select sum(coalesce(x.paid_amount_cents, x.amount_cents))
      from public.liquidation_installments x
      where x.plan_id = plan.id
        and x.status = 'paid'
    ), 0),
    'remaining_cents', greatest(
      0,
      plan.order_total_cents - coalesce((
        select sum(coalesce(x.paid_amount_cents, x.amount_cents))
        from public.liquidation_installments x
        where x.plan_id = plan.id
          and x.status = 'paid'
      ), 0)
    ),
    'next_due_on', (
      select x.due_on
      from public.liquidation_installments x
      where x.plan_id = plan.id
        and x.status in ('waiting_on_payment', 'in_review')
      order by x.seq
      limit 1
    ),
    'client_payment_method_kind', i.client_payment_method_kind,
    'client_payment_reference', i.client_payment_reference,
    'has_payment_proof', i.client_payment_proof_path is not null,
    'client_submitted_at', i.client_submitted_at,
    'paid_at', i.paid_at,
    'payment_methods', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', pm.id,
          'kind', pm.kind,
          'banco', pm.banco,
          'telefono', pm.telefono,
          'cedula', pm.cedula,
          'numero_cuenta', pm.numero_cuenta,
          'email', pm.email,
          'binance_id', pm.binance_id
        )
        order by pm.kind
      )
      from public.workshop_payment_methods pm
      where pm.workshop_id = i.workshop_id
        and pm.enabled = true
    ), '[]'::jsonb)
  )
  into result
  from public.liquidation_installments i
  join public.liquidation_payment_plans plan on plan.id = i.plan_id
  join public.liquidations l on l.id = i.liquidation_id
  join public.workshops w on w.id = i.workshop_id
  join public.customers c on c.id = l.customer_id
  where i.share_token = p_share_token;

  return result;
end;
$$;

revoke all on function public.get_shared_liquidation_installment(uuid) from public;
grant execute on function public.get_shared_liquidation_installment(uuid) to anon, authenticated;

create or replace function public.submit_installment_payment(
  p_share_token uuid,
  p_payment_method_id uuid,
  p_payment_reference text,
  p_payment_proof_path text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  inst public.liquidation_installments%rowtype;
  liq_status public.liquidation_status;
  plan_status public.liquidation_payment_plan_status;
  method_kind public.payment_method_kind;
  ref_text text;
  proof_path text;
  expected_prefix text;
begin
  if p_share_token is null or p_payment_method_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  ref_text := nullif(btrim(coalesce(p_payment_reference, '')), '');
  proof_path := nullif(btrim(coalesce(p_payment_proof_path, '')), '');

  select * into inst
  from public.liquidation_installments
  where share_token = p_share_token
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select l.status, p.status into liq_status, plan_status
  from public.liquidations l
  join public.liquidation_payment_plans p on p.liquidation_id = l.id
  where l.id = inst.liquidation_id
    and p.id = inst.plan_id;

  if inst.status <> 'waiting_on_payment'
     or liq_status <> 'waiting_on_payment'
     or plan_status <> 'active' then
    return jsonb_build_object('ok', false, 'error', 'not_accepting');
  end if;

  select kind into method_kind
  from public.workshop_payment_methods
  where id = p_payment_method_id
    and workshop_id = inst.workshop_id
    and enabled = true;

  if method_kind is null then
    return jsonb_build_object('ok', false, 'error', 'method');
  end if;

  if method_kind <> 'efectivo' and ref_text is null then
    return jsonb_build_object('ok', false, 'error', 'reference');
  end if;

  if proof_path is null then
    return jsonb_build_object('ok', false, 'error', 'proof');
  end if;

  expected_prefix := inst.workshop_id::text
    || '/liquidations/' || inst.liquidation_id::text
    || '/installments/' || inst.id::text
    || '/payment-proof/';
  if proof_path !~* ('^' || expected_prefix || '[0-9a-f-]{36}\.jpg$') then
    return jsonb_build_object('ok', false, 'error', 'proof');
  end if;

  update public.liquidation_installments
  set
    status = 'in_review',
    client_payment_method_id = p_payment_method_id,
    client_payment_method_kind = method_kind,
    client_payment_reference = ref_text,
    client_payment_proof_path = proof_path,
    client_submitted_at = now(),
    updated_at = now()
  where id = inst.id;

  return jsonb_build_object('ok', true, 'status', 'in_review');
end;
$$;

revoke all on function public.submit_installment_payment(uuid, uuid, text, text) from public;
grant execute on function public.submit_installment_payment(uuid, uuid, text, text) to anon, authenticated;

-- pay_owe_lines:start
-- One transaction: lock owe lines, debit Caja, mark paid.
-- Overlapping pays take those locks in id order; the loser sees them already paid and aborts.
drop function if exists public.pay_owe_lines(text, uuid[], uuid, uuid, text);

create or replace function public.pay_owe_lines(
  p_kind text,
  p_line_ids uuid[],
  p_payee_id uuid,
  p_destination_id uuid,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $pay_owe$
declare
  uid uuid := auth.uid();
  workshop uuid;
  expected integer;
  locked_count integer;
  total integer;
  movement_id uuid;
  dest_source public.payable_owe_destination_source;
  dest_kind public.payment_method_kind;
  member_role text;
  note_text text;
  v_updated integer;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;

  if p_kind is null or p_kind not in ('nomina_payout', 'proveedor_payout') then
    raise exception 'pay_failed';
  end if;

  if p_line_ids is null or cardinality(p_line_ids) < 1 then
    raise exception 'lines_required';
  end if;

  expected := cardinality(p_line_ids);
  if (
    select count(distinct x)::integer from unnest(p_line_ids) as t(x)
  ) <> expected then
    raise exception 'lines_not_found';
  end if;

  select wm.workshop_id into workshop
  from public.workshop_members wm
  where wm.user_id = uid
    and wm.role::text in ('owner', 'administrator');

  if workshop is null then
    raise exception 'forbidden';
  end if;

  perform pol.id
  from public.payable_owe_lines pol
  where pol.workshop_id = workshop
    and pol.id = any(p_line_ids)
  order by pol.id
  for update;

  select count(*)::integer into locked_count
  from public.payable_owe_lines pol
  where pol.workshop_id = workshop
    and pol.id = any(p_line_ids);

  if locked_count <> expected then
    raise exception 'lines_not_found';
  end if;

  if p_kind = 'nomina_payout' then
    if exists (
      select 1
      from public.payable_owe_lines pol
      where pol.workshop_id = workshop
        and pol.id = any(p_line_ids)
        and pol.status = 'assigned'
        and (
          pol.assignee_kind is distinct from 'member'
          or pol.member_user_id is distinct from p_payee_id
        )
    ) then
      raise exception 'member_mismatch';
    end if;

    if exists (
      select 1
      from public.payable_owe_lines pol
      where pol.workshop_id = workshop
        and pol.id = any(p_line_ids)
        and not (
          pol.status = 'assigned'
          and pol.assignee_kind = 'member'
          and pol.member_user_id = p_payee_id
        )
    ) then
      raise exception 'wrong_status';
    end if;

    select wm.role::text into member_role
    from public.workshop_members wm
    where wm.workshop_id = workshop
      and wm.user_id = p_payee_id;

    if member_role is null then
      raise exception 'pay_failed';
    end if;

    if member_role = 'owner' then
      select method.kind into dest_kind
      from public.workshop_payment_methods method
      where method.id = p_destination_id
        and method.workshop_id = workshop
        and method.enabled;
      dest_source := 'workshop_method';
    else
      select method.kind into dest_kind
      from public.member_payment_methods method
      where method.id = p_destination_id
        and method.workshop_id = workshop
        and method.member_user_id = p_payee_id
        and method.enabled;
      dest_source := 'member_method';
    end if;
  else
    if exists (
      select 1
      from public.payable_owe_lines pol
      where pol.workshop_id = workshop
        and pol.id = any(p_line_ids)
        and pol.status = 'assigned'
        and (
          pol.assignee_kind is distinct from 'provider'
          or pol.provider_id is distinct from p_payee_id
        )
    ) then
      raise exception 'provider_mismatch';
    end if;

    if exists (
      select 1
      from public.payable_owe_lines pol
      where pol.workshop_id = workshop
        and pol.id = any(p_line_ids)
        and not (
          pol.status = 'free'
          or (
            pol.status = 'assigned'
            and pol.assignee_kind = 'provider'
            and pol.provider_id = p_payee_id
          )
        )
    ) then
      raise exception 'wrong_status';
    end if;

    perform 1
    from public.service_providers sp
    where sp.id = p_payee_id
      and sp.workshop_id = workshop;

    if not found then
      raise exception 'provider_not_found';
    end if;

    select method.kind into dest_kind
    from public.provider_payment_methods method
    where method.id = p_destination_id
      and method.workshop_id = workshop
      and method.provider_id = p_payee_id
      and method.enabled;
    dest_source := 'provider_method';
  end if;

  if dest_kind is null then
    raise exception 'destination';
  end if;

  select coalesce(sum(pol.amount_cents), 0)::integer into total
  from public.payable_owe_lines pol
  where pol.workshop_id = workshop
    and pol.id = any(p_line_ids);

  if total <= 0 then
    raise exception 'pay_failed';
  end if;

  note_text := nullif(btrim(coalesce(p_notes, '')), '');

  insert into public.caja_movements (
    workshop_id,
    created_by,
    direction,
    kind,
    amount_cents,
    liquidation_id,
    notes
  ) values (
    workshop,
    uid,
    'debit',
    p_kind::public.caja_movement_kind,
    total,
    null,
    note_text
  )
  returning id into movement_id;

  update public.payable_owe_lines pol
  set
    status = 'paid',
    assignee_kind = case
      when p_kind = 'proveedor_payout' then 'provider'::public.payable_owe_assignee_kind
      else pol.assignee_kind
    end,
    provider_id = case
      when p_kind = 'proveedor_payout' then p_payee_id
      else pol.provider_id
    end,
    member_user_id = case
      when p_kind = 'proveedor_payout' then null
      else pol.member_user_id
    end,
    paid_at = now(),
    paid_by = uid,
    caja_movement_id = movement_id,
    payment_destination_source = dest_source,
    payment_destination_id = p_destination_id,
    payment_destination_kind = dest_kind,
    updated_at = now()
  where pol.workshop_id = workshop
    and pol.id = any(p_line_ids)
    and (
      (p_kind = 'nomina_payout' and pol.status = 'assigned')
      or (p_kind = 'proveedor_payout' and pol.status in ('free', 'assigned'))
    );

  get diagnostics v_updated = row_count;
  if v_updated <> expected then
    raise exception 'lines_changed';
  end if;

  return movement_id;
end;
$pay_owe$;

revoke all on function public.pay_owe_lines(text, uuid[], uuid, uuid, text) from public;
grant execute on function public.pay_owe_lines(text, uuid[], uuid, uuid, text) to authenticated;
-- pay_owe_lines:end
