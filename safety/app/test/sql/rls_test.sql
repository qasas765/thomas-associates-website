-- Proves two companies cannot read each other, a viewer cannot write,
-- a conflict keeps the server row, a new company has no rows, and
-- deleting an account removes a company that had only that person.
-- Run as a superuser after 00_local_stub.sql, the original migration, and
-- 20261209180000_delete_without_storage_sql.sql.
-- The SQL functions must not delete storage.objects. The app removes those
-- files with the Storage API before it calls them.

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'a@example.com'),
  ('22222222-2222-4222-8222-222222222222', 'b@example.com'),
  ('33333333-3333-4333-8333-333333333333', 'c@example.com');

-- User A creates a company and a site.
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","email":"a@example.com","role":"authenticated"}', false);

select safety.create_company(
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
  '{"name":"Alpha Co"}'::jsonb
);

select safety.apply_change(
  'sites',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01'::uuid,
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
  '{"id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01","name":"Main Shop","address":"","type":"Building / shop"}'::jsonb,
  null,
  'upsert',
  false
);

-- A new company has no inspections, people, chemicals, actions, or incidents.
do $$
declare n int;
begin
  select count(*) into n from safety.entries
  where company_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    and collection in ('records', 'people', 'chemicals', 'actions', 'incidents', 'equipment', 'photos');
  if n <> 0 then raise exception 'new company was not empty, found % operational rows', n; end if;
  if (select name from safety.companies where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') <> 'Alpha Co' then
    raise exception 'company name was not saved';
  end if;
end $$;

-- User B creates a different company and must not see Alpha.
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","email":"b@example.com","role":"authenticated"}', false);
select safety.create_company('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid, '{"name":"Beta Co"}'::jsonb);

do $$
declare n int;
begin
  select count(*) into n from safety.companies;
  if n <> 1 then raise exception 'user B can see % companies', n; end if;
  select count(*) into n from safety.entries;
  if n <> 0 then raise exception 'user B can see % rows from another company', n; end if;
end $$;

-- Writing into Alpha fails for B.
do $$
declare result jsonb;
begin
  result := safety.apply_change(
    'sites',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01'::uuid,
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
    '{"name":"stolen"}'::jsonb,
    null, 'upsert', false
  );
  if result->>'status' <> 'error' then raise exception 'user B wrote into Alpha: %', result; end if;
end $$;

-- A invites B as a viewer. B can read the site and cannot change it.
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","email":"a@example.com","role":"authenticated"}', false);
select safety.invite_member('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, 'b@example.com', 'viewer');

select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","email":"b@example.com","role":"authenticated"}', false);
select safety.accept_my_invites();

do $$
declare n int; result jsonb;
begin
  select count(*) into n from safety.entries
  where company_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and deleted_at is null;
  if n <> 1 then raise exception 'viewer B should see the site, saw %', n; end if;
  result := safety.apply_change(
    'sites',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01'::uuid,
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
    '{"name":"changed by viewer"}'::jsonb,
    1, 'upsert', false
  );
  if result->>'status' <> 'error' then raise exception 'viewer was allowed to write: %', result; end if;
end $$;

-- Promote B to inspector, then a stale write conflicts and the server row stays.
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","email":"a@example.com","role":"authenticated"}', false);
select safety.set_member_role(
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
  '22222222-2222-4222-8222-222222222222'::uuid,
  'inspector'
);

select safety.apply_change(
  'sites',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01'::uuid,
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
  '{"id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01","name":"Server Shop","address":"","type":"Building / shop"}'::jsonb,
  1, 'upsert', false
);

select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","email":"b@example.com","role":"authenticated"}', false);

do $$
declare result jsonb; name text;
begin
  result := safety.apply_change(
    'sites',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01'::uuid,
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
    '{"name":"Offline Shop"}'::jsonb,
    1, 'upsert', false
  );
  if result->>'status' <> 'conflict' then raise exception 'expected conflict, got %', result; end if;
  select data->>'name' into name from safety.entries
  where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01';
  if name <> 'Server Shop' then raise exception 'conflict overwrote the server, name is %', name; end if;
end $$;

-- anon cannot read the tables.
set role anon;
do $$
begin
  perform 1 from safety.companies;
  raise exception 'anon was able to read companies';
exception when insufficient_privilege then
  null;
end $$;

-- Account deletion removes a company that has only that person.
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","email":"c@example.com","role":"authenticated"}', false);
select safety.create_company('cccccccc-cccc-4ccc-8ccc-cccccccccccc'::uuid, '{}'::jsonb);
reset role;
insert into storage.objects (bucket_id, name)
values ('safety-files', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc/photos/pic.jpg');
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","email":"c@example.com","role":"authenticated"}', false);
select safety.delete_my_account();

reset role;
do $$
declare n int;
begin
  select count(*) into n from auth.users where id = '33333333-3333-4333-8333-333333333333';
  if n <> 0 then raise exception 'deleted user still exists'; end if;
  select count(*) into n from safety.companies where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  if n <> 0 then raise exception 'sole-member company was not deleted'; end if;
  select count(*) into n from storage.objects where name like 'cccccccc%';
  if n <> 1 then raise exception 'SQL deletion touched storage.objects (found % rows)', n; end if;
  select count(*) into n from safety.companies where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if n <> 1 then raise exception 'another company was deleted'; end if;
end $$;

-- Deleting a company leaves its storage row for the app to remove.
insert into storage.objects (bucket_id, name)
values ('safety-files', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/photos/keep-me.jpg');
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","email":"a@example.com","role":"authenticated"}', false);
select safety.delete_company('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid);
reset role;
do $$
declare n int;
begin
  select count(*) into n from safety.companies where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if n <> 0 then raise exception 'delete_company left the company'; end if;
  select count(*) into n from storage.objects where name like 'aaaaaaaa%';
  if n <> 1 then raise exception 'delete_company touched storage.objects (found % rows)', n; end if;
end $$;

select 'rls-ok' as result;
