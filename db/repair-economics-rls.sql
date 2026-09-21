-- Paste into Supabase → SQL → New query → Run.
-- Repairs owner RLS for economics tables (same pattern as workshop_invites).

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

grant select, insert, update, delete on table public.liquidatable_units to authenticated;
