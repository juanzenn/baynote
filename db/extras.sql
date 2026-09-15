-- Supabase extras that drizzle-kit push cannot manage (functions, auth triggers,
-- grants, storage). Idempotent — safe to re-run after every `npm run db:push`.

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
    'customers',
    'vehicles',
    'maintenance_records',
    'parts',
    'labor_entries',
    'photos',
    'vehicle_photos'
  ]
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t
    );
  end loop;
end;
$$;

-- Seed workshop columns from auth.users.raw_user_meta_data on sign-up
-- (keys must stay in sync with signupProfileMetadataKeys in db/schema.ts).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  workshop_name text := nullif(btrim(meta->>'workshop_name'), '');
  parts_markup_bps integer := 0;
  default_labor_rate_cents integer := 0;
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

  insert into public.profiles (
    id,
    workshop_name,
    parts_markup_bps,
    default_labor_rate_cents
  )
  values (
    new.id,
    workshop_name,
    parts_markup_bps,
    default_labor_rate_cents
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.customers,
  public.vehicles,
  public.maintenance_records,
  public.parts,
  public.labor_entries,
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
    and split_part(name, '/', 1) = auth.uid()::text
  )
  with check (
    bucket_id = 'workshop-media'
    and split_part(name, '/', 1) = auth.uid()::text
  );

-- After parts.markup_bps / delivery_cost_cents land (drizzle push defaults both to 0),
-- copy the workshop profile markup onto rows that still have the column default so
-- historical job totals keep the markup they previously derived live from the profile.
update public.parts p
set markup_bps = pr.parts_markup_bps
from public.profiles pr
where p.user_id = pr.id
  and p.markup_bps = 0
  and pr.parts_markup_bps > 0;
