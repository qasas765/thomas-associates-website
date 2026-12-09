-- Safety Management by Thomas Associates LLC
-- Company accounts, inspection records, and files for the Safety Management app.
--
-- This schema does not read or write public.leads. Run it in its own Supabase
-- project (recommended) or, if you must share a project with the website lead
-- list, in this separate schema. See safety/app/README.md.
--
-- After it succeeds: Dashboard → Project Settings → Data API → Exposed schemas
-- → add "safety". Then create nothing else by hand; the bucket is created below.

create extension if not exists pgcrypto;

create schema if not exists safety;

comment on schema safety is
  'Safety Management by Thomas Associates LLC. Isolated from the website lead list.';

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists safety.companies (
  id uuid primary key,
  name text not null default '',
  address text not null default '',
  phone text not null default '',
  safety_manager text not null default '',
  sm_email text not null default '',
  sm_phone text not null default '',
  notes text not null default '',
  logo text not null default '',
  profiles jsonb not null default '["general"]'::jsonb,
  intervals jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  server_updated_at timestamptz not null default clock_timestamp(),
  created_at timestamptz not null default clock_timestamp(),
  updated_by uuid,
  constraint safety_companies_logo_size check (char_length(logo) <= 600000),
  constraint safety_companies_profiles_array check (jsonb_typeof(profiles) = 'array')
);

create table if not exists safety.members (
  company_id uuid not null references safety.companies (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('admin', 'inspector', 'viewer')),
  created_at timestamptz not null default clock_timestamp(),
  primary key (company_id, user_id)
);

create table if not exists safety.invites (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references safety.companies (id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin', 'inspector', 'viewer')),
  invited_by uuid,
  created_at timestamptz not null default clock_timestamp(),
  accepted_at timestamptz,
  unique (company_id, email)
);

-- One row per site, person, equipment item, chemical, inspection, action,
-- incident, or photo. The app's object is stored as jsonb so a new field on
-- a checklist does not need a new column. Photos and SDS bytes live in the
-- safety-files bucket; this row only stores the path and caption.
create table if not exists safety.entries (
  company_id uuid not null references safety.companies (id) on delete cascade,
  collection text not null check (collection in (
    'sites', 'people', 'equipment', 'chemicals', 'records', 'actions', 'incidents', 'photos'
  )),
  id uuid not null,
  data jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  server_updated_at timestamptz not null default clock_timestamp(),
  deleted_at timestamptz,
  updated_by uuid,
  primary key (company_id, collection, id),
  constraint safety_entries_data_size check (octet_length(data::text) <= 1500000)
);

create index if not exists safety_entries_company_idx
  on safety.entries (company_id, server_updated_at);
create index if not exists safety_members_user_idx
  on safety.members (user_id);

-- ---------------------------------------------------------------------------
-- Version bumps. Clients send the version they last saw; the trigger is the
-- only thing that advances it, so a stale write can be rejected.
-- ---------------------------------------------------------------------------

create or replace function safety.bump_version()
returns trigger
language plpgsql
as $$
begin
  new.server_updated_at := clock_timestamp();
  if tg_op = 'INSERT' then
    new.version := 1;
  else
    new.version := coalesce(old.version, 0) + 1;
  end if;
  return new;
end;
$$;

drop trigger if exists safety_companies_bump on safety.companies;
create trigger safety_companies_bump
  before insert or update on safety.companies
  for each row execute function safety.bump_version();

drop trigger if exists safety_entries_bump on safety.entries;
create trigger safety_entries_bump
  before insert or update on safety.entries
  for each row execute function safety.bump_version();

-- ---------------------------------------------------------------------------
-- Membership helpers. security definer so policies can call them without
-- recursively re-checking row level security on safety.members.
-- ---------------------------------------------------------------------------

create or replace function safety.is_member(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = safety
as $$
  select exists (
    select 1 from safety.members
    where company_id = cid and user_id = auth.uid()
  );
$$;

create or replace function safety.member_role(cid uuid)
returns text
language sql
stable
security definer
set search_path = safety
as $$
  select role from safety.members
  where company_id = cid and user_id = auth.uid();
$$;

create or replace function safety.can_write(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = safety
as $$
  select coalesce(safety.member_role(cid) in ('admin', 'inspector'), false);
$$;

create or replace function safety.is_admin(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = safety
as $$
  select coalesce(safety.member_role(cid) = 'admin', false);
$$;

create or replace function safety._admin_count(cid uuid)
returns integer
language sql
stable
security definer
set search_path = safety
as $$
  select count(*)::integer from safety.members
  where company_id = cid and role = 'admin';
$$;

-- ---------------------------------------------------------------------------
-- Profile JSON ↔ columns. Keys match the app (camelCase).
-- ---------------------------------------------------------------------------

create or replace function safety._apply_company_fields(p_data jsonb)
returns jsonb
language plpgsql
immutable
as $$
begin
  if p_data is null then
    p_data := '{}'::jsonb;
  end if;
  if char_length(coalesce(p_data->>'logo', '')) > 600000 then
    raise exception 'Logo is too large. Use a smaller image.';
  end if;
  if p_data ? 'profiles' and jsonb_typeof(p_data->'profiles') is distinct from 'array' then
    raise exception 'profiles must be a list';
  end if;
  return jsonb_build_object(
    'name', coalesce(p_data->>'name', ''),
    'address', coalesce(p_data->>'address', ''),
    'phone', coalesce(p_data->>'phone', ''),
    'safety_manager', coalesce(p_data->>'safetyManager', ''),
    'sm_email', coalesce(p_data->>'smEmail', ''),
    'sm_phone', coalesce(p_data->>'smPhone', ''),
    'notes', coalesce(p_data->>'notes', ''),
    'logo', coalesce(p_data->>'logo', ''),
    'profiles', coalesce(p_data->'profiles', '["general"]'::jsonb),
    'intervals', coalesce(p_data->'intervals', '{}'::jsonb)
  );
end;
$$;

create or replace function safety._company_json(c safety.companies)
returns jsonb
language sql
immutable
as $$
  select jsonb_build_object(
    'id', c.id,
    'name', c.name,
    'address', c.address,
    'phone', c.phone,
    'safetyManager', c.safety_manager,
    'smEmail', c.sm_email,
    'smPhone', c.sm_phone,
    'notes', c.notes,
    'logo', c.logo,
    'profiles', c.profiles,
    'intervals', c.intervals,
    'createdAt', to_char(c.created_at at time zone 'UTC', 'YYYY-MM-DD')
  );
$$;

-- ---------------------------------------------------------------------------
-- Writes. The browser uses these functions. Direct table writes are denied.
-- p_base is the version the device last saved. A mismatch is a conflict:
-- the server row is kept and returned so the device can show both copies.
-- p_force is the "keep my copy" choice after a conflict.
-- ---------------------------------------------------------------------------

create or replace function safety.create_company(p_id uuid, p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = safety
as $$
declare
  fields jsonb;
  row safety.companies;
begin
  if auth.uid() is null then
    return jsonb_build_object('status', 'error', 'message', 'Sign in first.');
  end if;
  if p_id is null then
    return jsonb_build_object('status', 'error', 'message', 'Missing company id.');
  end if;

  if exists (select 1 from safety.companies where id = p_id) then
    if not safety.is_admin(p_id) then
      return jsonb_build_object('status', 'error', 'message', 'That company already exists.');
    end if;
    select * into row from safety.companies where id = p_id;
    return jsonb_build_object('status', 'ok', 'version', row.version, 'data', safety._company_json(row));
  end if;

  fields := safety._apply_company_fields(coalesce(p_data, '{}'::jsonb));
  insert into safety.companies (
    id, name, address, phone, safety_manager, sm_email, sm_phone, notes, logo, profiles, intervals, updated_by
  ) values (
    p_id, fields->>'name', fields->>'address', fields->>'phone', fields->>'safety_manager', fields->>'sm_email', fields->>'sm_phone',
    fields->>'notes', fields->>'logo', fields->'profiles', fields->'intervals', auth.uid()
  )
  returning * into row;

  insert into safety.members (company_id, user_id, role)
  values (p_id, auth.uid(), 'admin');

  return jsonb_build_object('status', 'ok', 'version', row.version, 'data', safety._company_json(row));
exception when others then
  return jsonb_build_object('status', 'error', 'message', sqlerrm);
end;
$$;

create or replace function safety.apply_change(
  p_kind text,
  p_id uuid,
  p_company_id uuid,
  p_data jsonb,
  p_base integer,
  p_op text,
  p_force boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = safety
as $$
declare
  fields jsonb;
  crow safety.companies;
  erow safety.entries;
  found_version integer;
  found_deleted timestamptz;
  found_data jsonb;
begin
  if auth.uid() is null then
    return jsonb_build_object('status', 'error', 'message', 'Sign in first.');
  end if;
  if p_op not in ('upsert', 'delete') then
    return jsonb_build_object('status', 'error', 'message', 'Unknown operation.');
  end if;

  if p_kind = 'company' then
    if not safety.can_write(p_id) then
      return jsonb_build_object('status', 'error', 'message', 'You have view-only access to this company.');
    end if;
    select version, safety._company_json(companies) into found_version, found_data
    from safety.companies where id = p_id;
    if found_version is null then
      return jsonb_build_object('status', 'error', 'message', 'Company not found.');
    end if;
    if p_op = 'delete' then
      return jsonb_build_object('status', 'error', 'message', 'Use delete company.');
    end if;
    if not p_force and found_version is distinct from p_base then
      return jsonb_build_object('status', 'conflict', 'version', found_version, 'data', found_data);
    end if;
    fields := safety._apply_company_fields(coalesce(p_data, '{}'::jsonb));
    update safety.companies set
      name = fields->>'name',
      address = fields->>'address',
      phone = fields->>'phone',
      safety_manager = fields->>'safety_manager',
      sm_email = fields->>'sm_email',
      sm_phone = fields->>'sm_phone',
      notes = fields->>'notes',
      logo = fields->>'logo',
      profiles = fields->'profiles',
      intervals = fields->'intervals',
      updated_by = auth.uid()
    where id = p_id
      and (p_force or version = p_base)
    returning * into crow;
    if not found then
      select version, safety._company_json(companies) into found_version, found_data
      from safety.companies where id = p_id;
      return jsonb_build_object('status', 'conflict', 'version', found_version, 'data', found_data);
    end if;
    return jsonb_build_object('status', 'ok', 'version', crow.version, 'data', safety._company_json(crow));
  end if;

  if p_kind not in ('sites', 'people', 'equipment', 'chemicals', 'records', 'actions', 'incidents', 'photos') then
    return jsonb_build_object('status', 'error', 'message', 'Unknown collection.');
  end if;
  if p_company_id is null or p_id is null then
    return jsonb_build_object('status', 'error', 'message', 'Missing id.');
  end if;
  if not safety.can_write(p_company_id) then
    return jsonb_build_object('status', 'error', 'message', 'You have view-only access to this company.');
  end if;
  if octet_length(coalesce(p_data, '{}'::jsonb)::text) > 1500000 then
    return jsonb_build_object('status', 'error', 'message', 'That record is too large to store.');
  end if;

  select version, deleted_at, data into found_version, found_deleted, found_data
  from safety.entries
  where company_id = p_company_id and collection = p_kind and id = p_id;

  if found_version is null then
    if p_op = 'delete' then
      return jsonb_build_object('status', 'ok', 'version', null, 'deleted_at', null, 'data', '{}'::jsonb);
    end if;
    insert into safety.entries (company_id, collection, id, data, updated_by)
    values (p_company_id, p_kind, p_id, coalesce(p_data, '{}'::jsonb), auth.uid())
    returning * into erow;
    return jsonb_build_object(
      'status', 'ok', 'version', erow.version, 'deleted_at', erow.deleted_at, 'data', erow.data
    );
  end if;

  if not p_force and found_version is distinct from p_base then
    return jsonb_build_object(
      'status', 'conflict',
      'version', found_version,
      'deleted_at', found_deleted,
      'data', found_data
    );
  end if;

  if p_op = 'delete' then
    update safety.entries
      set deleted_at = clock_timestamp(), updated_by = auth.uid()
    where company_id = p_company_id and collection = p_kind and id = p_id
      and (p_force or version = p_base)
    returning * into erow;
  else
    update safety.entries
      set data = coalesce(p_data, '{}'::jsonb), deleted_at = null, updated_by = auth.uid()
    where company_id = p_company_id and collection = p_kind and id = p_id
      and (p_force or version = p_base)
    returning * into erow;
  end if;
  if not found then
    select version, deleted_at, data into found_version, found_deleted, found_data
    from safety.entries
    where company_id = p_company_id and collection = p_kind and id = p_id;
    return jsonb_build_object(
      'status', 'conflict', 'version', found_version, 'deleted_at', found_deleted, 'data', found_data
    );
  end if;

  return jsonb_build_object(
    'status', 'ok', 'version', erow.version, 'deleted_at', erow.deleted_at, 'data', erow.data
  );
end;
$$;

create or replace function safety.delete_company(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = safety, storage
as $$
begin
  if auth.uid() is null then
    return jsonb_build_object('status', 'error', 'message', 'Sign in first.');
  end if;
  if not safety.is_admin(p_id) then
    return jsonb_build_object('status', 'error', 'message', 'Only an admin can delete the company.');
  end if;
  if to_regclass('storage.objects') is not null then
    delete from storage.objects
    where bucket_id = 'safety-files'
      and (storage.foldername(name))[1] = p_id::text;
  end if;
  delete from safety.companies where id = p_id;
  return jsonb_build_object('status', 'ok');
end;
$$;

create or replace function safety.invite_member(p_company uuid, p_email text, p_role text)
returns jsonb
language plpgsql
security definer
set search_path = safety, auth
as $$
declare
  clean text;
  existing uuid;
begin
  if auth.uid() is null then
    return jsonb_build_object('status', 'error', 'message', 'Sign in first.');
  end if;
  if not safety.is_admin(p_company) then
    return jsonb_build_object('status', 'error', 'message', 'Only an admin can invite people.');
  end if;
  if p_role not in ('admin', 'inspector', 'viewer') then
    return jsonb_build_object('status', 'error', 'message', 'Role must be admin, inspector, or viewer.');
  end if;
  clean := lower(trim(coalesce(p_email, '')));
  if clean !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return jsonb_build_object('status', 'error', 'message', 'Enter a valid email address.');
  end if;

  insert into safety.invites (company_id, email, role, invited_by)
  values (p_company, clean, p_role, auth.uid())
  on conflict (company_id, email) do update
    set role = excluded.role, invited_by = excluded.invited_by, accepted_at = null;

  select id into existing from auth.users where lower(email) = clean limit 1;
  if existing is not null then
    insert into safety.members (company_id, user_id, role)
    values (p_company, existing, p_role)
    on conflict (company_id, user_id) do update set role = excluded.role;
    update safety.invites set accepted_at = clock_timestamp()
    where company_id = p_company and email = clean;
    return jsonb_build_object('status', 'ok', 'pending', false);
  end if;

  return jsonb_build_object('status', 'ok', 'pending', true);
end;
$$;

create or replace function safety.accept_my_invites()
returns jsonb
language plpgsql
security definer
set search_path = safety, auth
as $$
declare
  addr text;
  n integer := 0;
begin
  if auth.uid() is null then
    return jsonb_build_object('status', 'error', 'message', 'Sign in first.', 'accepted', 0);
  end if;
  addr := lower(coalesce(auth.jwt()->>'email', ''));
  if addr = '' then
    return jsonb_build_object('status', 'ok', 'accepted', 0);
  end if;

  insert into safety.members (company_id, user_id, role)
  select i.company_id, auth.uid(), i.role
  from safety.invites i
  where i.email = addr and i.accepted_at is null
  on conflict (company_id, user_id) do update set role = excluded.role;

  get diagnostics n = row_count;

  update safety.invites
    set accepted_at = clock_timestamp()
  where email = addr and accepted_at is null;

  return jsonb_build_object('status', 'ok', 'accepted', n);
end;
$$;

create or replace function safety.list_members(p_company uuid)
returns table (user_id uuid, email text, role text)
language plpgsql
security definer
set search_path = safety, auth
as $$
begin
  if not safety.is_admin(p_company) then
    raise exception 'Only an admin can view the member list.';
  end if;
  return query
    select m.user_id, u.email::text, m.role
    from safety.members m
    join auth.users u on u.id = m.user_id
    where m.company_id = p_company
    order by u.email;
end;
$$;

create or replace function safety.list_invites(p_company uuid)
returns table (email text, role text, created_at timestamptz)
language plpgsql
security definer
set search_path = safety
as $$
begin
  if not safety.is_admin(p_company) then
    raise exception 'Only an admin can view invites.';
  end if;
  return query
    select i.email, i.role, i.created_at
    from safety.invites i
    where i.company_id = p_company and i.accepted_at is null
    order by i.created_at desc;
end;
$$;

create or replace function safety.set_member_role(p_company uuid, p_user uuid, p_role text)
returns jsonb
language plpgsql
security definer
set search_path = safety
as $$
declare
  current_role text;
begin
  if not safety.is_admin(p_company) then
    return jsonb_build_object('status', 'error', 'message', 'Only an admin can change roles.');
  end if;
  if p_role not in ('admin', 'inspector', 'viewer') then
    return jsonb_build_object('status', 'error', 'message', 'Role must be admin, inspector, or viewer.');
  end if;
  select role into current_role from safety.members
  where company_id = p_company and user_id = p_user;
  if current_role is null then
    return jsonb_build_object('status', 'error', 'message', 'That person is not in this company.');
  end if;
  if current_role = 'admin' and p_role <> 'admin' and safety._admin_count(p_company) < 2 then
    return jsonb_build_object('status', 'error', 'message', 'The company needs at least one admin.');
  end if;
  update safety.members set role = p_role
  where company_id = p_company and user_id = p_user;
  return jsonb_build_object('status', 'ok');
end;
$$;

create or replace function safety.remove_member(p_company uuid, p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = safety, auth
as $$
declare
  current_role text;
  addr text;
begin
  if not safety.is_admin(p_company) then
    return jsonb_build_object('status', 'error', 'message', 'Only an admin can remove people.');
  end if;
  if p_user = auth.uid() then
    return jsonb_build_object('status', 'error', 'message', 'You cannot remove yourself here. Delete your account from the Account page, or ask another admin to remove you.');
  end if;
  select role into current_role from safety.members
  where company_id = p_company and user_id = p_user;
  if current_role is null then
    return jsonb_build_object('status', 'ok');
  end if;
  if current_role = 'admin' and safety._admin_count(p_company) < 2 then
    return jsonb_build_object('status', 'error', 'message', 'The company needs at least one admin.');
  end if;
  delete from safety.members where company_id = p_company and user_id = p_user;
  select lower(email) into addr from auth.users where id = p_user;
  if addr is not null then
    delete from safety.invites where company_id = p_company and email = addr;
  end if;
  return jsonb_build_object('status', 'ok');
end;
$$;

-- Removes the signed-in login. Companies where this person is the only member
-- are deleted, including their files. Companies with other people stay, and
-- this person loses access.
create or replace function safety.delete_my_account()
returns jsonb
language plpgsql
security definer
set search_path = safety, storage, auth
as $$
declare
  uid uuid;
  cid uuid;
begin
  uid := auth.uid();
  if uid is null then
    return jsonb_build_object('status', 'error', 'message', 'Sign in first.');
  end if;

  for cid in
    select m.company_id
    from safety.members m
    where m.user_id = uid
      and not exists (
        select 1 from safety.members o
        where o.company_id = m.company_id and o.user_id <> uid
      )
  loop
    if to_regclass('storage.objects') is not null then
      delete from storage.objects
      where bucket_id = 'safety-files'
        and (storage.foldername(name))[1] = cid::text;
    end if;
    delete from safety.companies where id = cid;
  end loop;

  delete from safety.members where user_id = uid;
  delete from safety.invites
  where email = lower(coalesce(auth.jwt()->>'email', ''));

  if to_regclass('auth.sessions') is not null then
    delete from auth.sessions where user_id = uid;
  end if;
  if to_regclass('auth.refresh_tokens') is not null then
    begin
      delete from auth.refresh_tokens where user_id = uid::text;
    exception when others then
      delete from auth.refresh_tokens where user_id::text = uid::text;
    end;
  end if;
  if to_regclass('auth.identities') is not null then
    delete from auth.identities where user_id = uid;
  end if;
  if to_regclass('auth.mfa_factors') is not null then
    delete from auth.mfa_factors where user_id = uid;
  end if;
  if to_regclass('auth.one_time_tokens') is not null then
    delete from auth.one_time_tokens where user_id = uid;
  end if;
  delete from auth.users where id = uid;

  return jsonb_build_object('status', 'ok');
end;
$$;

-- ---------------------------------------------------------------------------
-- Row level security. Reads only. Writes go through the functions above,
-- which check the role themselves.
-- ---------------------------------------------------------------------------

alter table safety.companies enable row level security;
alter table safety.members enable row level security;
alter table safety.invites enable row level security;
alter table safety.entries enable row level security;

drop policy if exists safety_companies_select on safety.companies;
create policy safety_companies_select on safety.companies
  for select to authenticated
  using (safety.is_member(id));

drop policy if exists safety_members_select on safety.members;
create policy safety_members_select on safety.members
  for select to authenticated
  using (safety.is_member(company_id));

drop policy if exists safety_invites_select on safety.invites;
create policy safety_invites_select on safety.invites
  for select to authenticated
  using (safety.is_admin(company_id));

drop policy if exists safety_entries_select on safety.entries;
create policy safety_entries_select on safety.entries
  for select to authenticated
  using (safety.is_member(company_id));

-- ---------------------------------------------------------------------------
-- Grants. anon (the public website key, before login) gets nothing here.
-- ---------------------------------------------------------------------------

revoke all on schema safety from public;
grant usage on schema safety to authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on schema safety from anon';
  end if;
end $$;

revoke all on all tables in schema safety from public, authenticated;
grant select on safety.companies, safety.members, safety.invites, safety.entries to authenticated;

do $$
declare fn text;
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables in schema safety from anon';
  end if;
  foreach fn in array array[
    'is_member(uuid)',
    'member_role(uuid)',
    'can_write(uuid)',
    'is_admin(uuid)',
    '_admin_count(uuid)',
    '_apply_company_fields(jsonb)',
    '_company_json(safety.companies)',
    'create_company(uuid, jsonb)',
    'apply_change(text, uuid, uuid, jsonb, integer, text, boolean)',
    'delete_company(uuid)',
    'invite_member(uuid, text, text)',
    'accept_my_invites()',
    'list_members(uuid)',
    'list_invites(uuid)',
    'set_member_role(uuid, uuid, text)',
    'remove_member(uuid, uuid)',
    'delete_my_account()',
    'bump_version()'
  ]
  loop
    execute format('revoke all on function safety.%s from public', fn);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function safety.%s from anon', fn);
    end if;
  end loop;
end $$;

grant execute on function safety.is_member(uuid) to authenticated;
grant execute on function safety.member_role(uuid) to authenticated;
grant execute on function safety.can_write(uuid) to authenticated;
grant execute on function safety.is_admin(uuid) to authenticated;
grant execute on function safety.create_company(uuid, jsonb) to authenticated;
grant execute on function safety.apply_change(text, uuid, uuid, jsonb, integer, text, boolean) to authenticated;
grant execute on function safety.delete_company(uuid) to authenticated;
grant execute on function safety.invite_member(uuid, text, text) to authenticated;
grant execute on function safety.accept_my_invites() to authenticated;
grant execute on function safety.list_members(uuid) to authenticated;
grant execute on function safety.list_invites(uuid) to authenticated;
grant execute on function safety.set_member_role(uuid, uuid, text) to authenticated;
grant execute on function safety.remove_member(uuid, uuid) to authenticated;
grant execute on function safety.delete_my_account() to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticator') then
    grant usage on schema safety to authenticator;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant usage on schema safety to service_role;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- File bucket. Photos, SDS files, and nothing else. Path:
--   {company_id}/photos/{photo_id}.jpg
--   {company_id}/sds/{file_id}
-- The first folder is the company id. Policies refuse any other company.
-- ---------------------------------------------------------------------------

do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'storage schema not present; create the safety-files bucket in the dashboard';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit)
  values ('safety-files', 'safety-files', false, 10485760)
  on conflict (id) do update
    set public = false, file_size_limit = excluded.file_size_limit;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'safety_files_read'
  ) then
    create policy safety_files_read on storage.objects
      for select to authenticated
      using (
        bucket_id = 'safety-files'
        and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
        and safety.is_member(((storage.foldername(name))[1])::uuid)
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'safety_files_insert'
  ) then
    create policy safety_files_insert on storage.objects
      for insert to authenticated
      with check (
        bucket_id = 'safety-files'
        and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
        and safety.can_write(((storage.foldername(name))[1])::uuid)
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'safety_files_update'
  ) then
    create policy safety_files_update on storage.objects
      for update to authenticated
      using (
        bucket_id = 'safety-files'
        and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
        and safety.can_write(((storage.foldername(name))[1])::uuid)
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'safety_files_delete'
  ) then
    create policy safety_files_delete on storage.objects
      for delete to authenticated
      using (
        bucket_id = 'safety-files'
        and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
        and safety.can_write(((storage.foldername(name))[1])::uuid)
      );
  end if;
end $$;

notify pgrst, 'reload schema';
