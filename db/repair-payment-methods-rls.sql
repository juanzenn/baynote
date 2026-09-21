-- Paste into Supabase → SQL → New query → Run.
-- Owner RLS for workshop payment methods (same pattern as workshop_invites).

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
