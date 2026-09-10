-- Profiles are 1:1 with auth.users.
alter table public.profiles
  drop constraint if exists profiles_id_fkey;--> statement-breakpoint

alter table public.profiles
  add constraint profiles_id_fkey
  foreign key (id) references auth.users (id) on delete cascade;--> statement-breakpoint

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;--> statement-breakpoint

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles',
    'customers',
    'vehicles',
    'maintenance_records',
    'parts',
    'labor_entries',
    'photos'
  ]
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t
    );
  end loop;
end;
$$;--> statement-breakpoint

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;--> statement-breakpoint

drop trigger if exists on_auth_user_created on auth.users;--> statement-breakpoint

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();--> statement-breakpoint

alter table public.profiles enable row level security;--> statement-breakpoint
alter table public.customers enable row level security;--> statement-breakpoint
alter table public.vehicles enable row level security;--> statement-breakpoint
alter table public.maintenance_records enable row level security;--> statement-breakpoint
alter table public.parts enable row level security;--> statement-breakpoint
alter table public.labor_entries enable row level security;--> statement-breakpoint
alter table public.photos enable row level security;--> statement-breakpoint

drop policy if exists "profiles_own" on public.profiles;--> statement-breakpoint
create policy "profiles_own"
  on public.profiles
  for all
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());--> statement-breakpoint

drop policy if exists "customers_own" on public.customers;--> statement-breakpoint
create policy "customers_own"
  on public.customers
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());--> statement-breakpoint

drop policy if exists "vehicles_own" on public.vehicles;--> statement-breakpoint
create policy "vehicles_own"
  on public.vehicles
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());--> statement-breakpoint

drop policy if exists "maintenance_records_own" on public.maintenance_records;--> statement-breakpoint
create policy "maintenance_records_own"
  on public.maintenance_records
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());--> statement-breakpoint

drop policy if exists "parts_own" on public.parts;--> statement-breakpoint
create policy "parts_own"
  on public.parts
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());--> statement-breakpoint

drop policy if exists "labor_entries_own" on public.labor_entries;--> statement-breakpoint
create policy "labor_entries_own"
  on public.labor_entries
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());--> statement-breakpoint

drop policy if exists "photos_own" on public.photos;--> statement-breakpoint
create policy "photos_own"
  on public.photos
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());--> statement-breakpoint

grant usage on schema public to authenticated;--> statement-breakpoint
grant select, insert, update, delete on
  public.profiles,
  public.customers,
  public.vehicles,
  public.maintenance_records,
  public.parts,
  public.labor_entries,
  public.photos
  to authenticated;--> statement-breakpoint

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
  allowed_mime_types = excluded.allowed_mime_types;--> statement-breakpoint

drop policy if exists "workshop_media_own" on storage.objects;--> statement-breakpoint
create policy "workshop_media_own"
  on storage.objects
  for all
  to authenticated
  using (
    bucket_id = 'workshop-media'
    and split_part(name, '/', 1) = auth.uid()::text
  )
  with check (
    bucket_id = 'workshop-media'
    and split_part(name, '/', 1) = auth.uid()::text
  );
