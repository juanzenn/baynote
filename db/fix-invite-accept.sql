-- Paste into Supabase SQL editor to fix invite → workshop_members attach.
-- Safe to re-run.

create extension if not exists pgcrypto with schema extensions;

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
  exception when others then
    parts_markup_bps := 0;
  end;

  begin
    default_labor_rate_cents := (meta->>'default_labor_rate_cents')::integer;
  exception when others then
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

  if invite_token is not null then
    begin
      perform public.accept_workshop_invite_for_user(invite_token, new.id);
    exception when others then
      raise warning 'invite accept on signup failed for %: %', new.id, sqlerrm;
    end;
    return new;
  end if;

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

revoke all on function public.hash_invite_token(text) from public;
revoke all on function public.accept_workshop_invite_for_user(text, uuid) from public;
revoke all on function public.accept_workshop_invite(text) from public;
revoke all on function public.accept_workshop_invite_by_hash(text) from public;
grant execute on function public.accept_workshop_invite(text) to authenticated;
grant execute on function public.accept_workshop_invite_by_hash(text) to authenticated;
