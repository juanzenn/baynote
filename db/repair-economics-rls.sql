-- Paste into Supabase → SQL → New query → Run.
-- Repairs economics RLS so Pagos / liquidations / part+labor sync work.

-- Payment methods (owner-only, same pattern as workshop_invites)
alter table if exists public.workshop_payment_methods enable row level security;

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

grant select, insert, update, delete on table public.workshop_payment_methods to authenticated;

-- Liquidation batches (owner-only)
alter table if exists public.liquidation_batches enable row level security;

drop policy if exists "liquidation_batches_owner_select" on public.liquidation_batches;
drop policy if exists "liquidation_batches_owner_insert" on public.liquidation_batches;
drop policy if exists "liquidation_batches_owner_update" on public.liquidation_batches;
drop policy if exists "liquidation_batches_owner_delete" on public.liquidation_batches;
drop policy if exists "liquidation_batches_owner_all" on public.liquidation_batches;

create policy "liquidation_batches_owner_all"
  on public.liquidation_batches
  for all
  to authenticated
  using (public.is_workshop_owner(workshop_id))
  with check (public.is_workshop_owner(workshop_id));

grant select, insert, update, delete on table public.liquidation_batches to authenticated;

-- Liquidatable units (any workshop member — synced after part/labor saves)
alter table if exists public.liquidatable_units enable row level security;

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
  with check (public.is_workshop_member(workshop_id));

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
