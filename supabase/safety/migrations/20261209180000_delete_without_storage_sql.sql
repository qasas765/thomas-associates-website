-- Safety Management: stop deleting storage.objects from SQL.
--
-- Hosted Supabase rejects every DELETE on storage.objects, including a
-- delete that matches no rows, with:
--   Direct deletion from storage tables is not allowed. Use the Storage API instead.
-- That made safety.delete_my_account and safety.delete_company return HTTP 403.
--
-- The app now removes the company's files with the Storage API (the signed-in
-- user's session and the bucket's row-level security) before it calls these
-- functions. These functions only remove the database rows.
--
-- Paste this whole file into the Supabase SQL editor and run it once.
-- It is safe to run again.

create or replace function safety.delete_company(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = safety
as $$
begin
  if auth.uid() is null then
    return jsonb_build_object('status', 'error', 'message', 'Sign in first.');
  end if;
  if not safety.is_admin(p_id) then
    return jsonb_build_object('status', 'error', 'message', 'Only an admin can delete the company.');
  end if;
  delete from safety.companies where id = p_id;
  return jsonb_build_object('status', 'ok');
end;
$$;

create or replace function safety.delete_my_account()
returns jsonb
language plpgsql
security definer
set search_path = safety, auth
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
