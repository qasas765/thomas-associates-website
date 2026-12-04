-- Thomas Associates LLC: lead database
-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.

create table if not exists public.leads (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  name             text not null check (char_length(name) between 1 and 200),
  email            text not null check (char_length(email) between 3 and 320),
  company          text check (char_length(company) <= 200),
  phone            text check (char_length(phone) <= 50),
  cage_code        text check (char_length(cage_code) <= 20),
  service_interest text check (char_length(service_interest) <= 200),
  message          text check (char_length(message) <= 5000),
  source_page      text check (char_length(source_page) <= 300),
  -- Fields only Darrell edits, to run the client list:
  status           text not null default 'new',   -- new, contacted, quoted, won, lost
  notes            text
);

create index if not exists leads_created_at_idx on public.leads (created_at desc);

-- Security: visitors can only ADD a lead. They cannot read, edit, or delete anything.
alter table public.leads enable row level security;

drop policy if exists "Website visitors can add a lead" on public.leads;
create policy "Website visitors can add a lead"
  on public.leads for insert
  to anon
  with check (status = 'new');

revoke all on public.leads from anon, authenticated;
grant insert (name, email, company, phone, cage_code, service_interest, message, source_page)
  on public.leads to anon;

-- Darrell views and manages leads by logging in to the Supabase dashboard
-- (Table Editor > leads), which bypasses these rules. You can export to CSV there.
