-- Re-run this complete script safely after updating the project.
create extension if not exists pgcrypto;
create sequence if not exists public.team_seq start 1;

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  team_id text unique not null default ('LUM-' || lpad(nextval('public.team_seq')::text, 4, '0')),
  college_name text not null,
  team_name text not null,
  team_name_key text generated always as (lower(regexp_replace(trim(team_name), '\s+', ' ', 'g'))) stored unique,
  member1_name text not null,
  member2_name text,
  member3_name text,
  member4_name text,
  member_count int not null check (member_count between 2 and 4),
  gmail_primary text not null,
  gmail_secondary text,
  phone_primary text not null,
  phone_secondary text,
  utr text not null unique,
  payment_amount int not null default 399,
  screenshot_path text,
  screenshot_file_name text,
  screenshot_uploaded boolean not null default false,
  upload_token_hash text,
  verification_status text not null default 'skipped' check (verification_status in ('match','mismatch','unreadable','skipped')),
  verification_details jsonb,
  verification_attempts int not null default 0,
  screenshot_sha256 text,
  payment_status text not null default 'pending' check (payment_status in ('pending','approved','rejected')),
  admin_note text,
  created_at timestamptz not null default now()
);
alter table public.teams add column if not exists upload_token_hash text;
alter table public.teams add column if not exists verification_status text not null default 'skipped';
alter table public.teams add column if not exists verification_details jsonb;
alter table public.teams add column if not exists verification_attempts int not null default 0;
alter table public.teams add column if not exists screenshot_sha256 text;
alter table public.teams drop constraint if exists teams_verification_status_check;
alter table public.teams add constraint teams_verification_status_check check (verification_status in ('match','mismatch','unreadable','skipped')) not valid;
alter table public.teams drop constraint if exists teams_verification_attempts_check;
alter table public.teams add constraint teams_verification_attempts_check check (verification_attempts >= 0) not valid;
alter table public.teams drop constraint if exists teams_member_count_check;
alter table public.teams add constraint teams_member_count_check check (member_count between 2 and 4) not valid;
alter table public.teams enable row level security;
grant all privileges on table public.teams to service_role;
create index if not exists teams_created_at_idx on public.teams(created_at desc);
create index if not exists teams_payment_status_idx on public.teams(payment_status);
create unique index if not exists teams_screenshot_sha256_unique_idx on public.teams(screenshot_sha256) where screenshot_sha256 is not null and payment_status <> 'rejected';

create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  max_teams int not null default 20 check (max_teams between 1 and 500),
  registration_open boolean not null default true
);
alter table public.app_settings enable row level security;
grant all privileges on table public.app_settings to service_role;
insert into public.app_settings (id, max_teams, registration_open)
values (1, 20, true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-screenshots','payment-screenshots',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop function if exists public.register_team(jsonb, int);
drop function if exists public.register_team(jsonb);
drop function if exists public.cleanup_unfinished_teams();
create function public.cleanup_unfinished_teams()
returns table(team_id text, screenshot_path text, age_min int)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row record;
begin
  perform pg_advisory_xact_lock(4815162342);
  for v_row in
    delete from public.teams as t
    where t.payment_status = 'pending'
      and t.screenshot_uploaded = false
      and t.created_at < now() - interval '30 minutes'
    returning t.team_id, t.screenshot_path,
      floor(extract(epoch from (now() - t.created_at)) / 60)::int as age_min
  loop
    raise log '[cleanup] deleted team=% reason=unfinished age_min=%', v_row.team_id, v_row.age_min;
    team_id := v_row.team_id;
    screenshot_path := v_row.screenshot_path;
    age_min := v_row.age_min;
    return next;
  end loop;
end;
$$;
revoke all on function public.cleanup_unfinished_teams() from public, anon, authenticated;
grant execute on function public.cleanup_unfinished_teams() to service_role;

create or replace function public.register_team(p jsonb)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_max int;
  v_open boolean;
  v_filled int;
  v_team_id text;
  v_member_count int;
begin
  perform pg_advisory_xact_lock(4815162342);
  v_member_count := (p->>'member_count')::int;
  if v_member_count is null or v_member_count not between 2 and 4 then
    raise exception 'INVALID_TEAM_SIZE' using errcode = 'P0001';
  end if;
  select max_teams, registration_open into v_max, v_open
  from public.app_settings where id = 1 for update;
  if not found then
    insert into public.app_settings (id) values (1)
    on conflict (id) do nothing;
    select max_teams, registration_open into v_max, v_open
    from public.app_settings where id = 1 for update;
  end if;
  if not v_open then raise exception 'REGISTRATION_CLOSED' using errcode = 'P0001'; end if;
  select count(*) into v_filled from public.teams
  where payment_status <> 'rejected'
    and not (payment_status = 'pending' and screenshot_uploaded = false and created_at < now() - interval '30 minutes');
  if v_filled >= v_max then raise exception 'REGISTRATION_FULL' using errcode = 'P0001'; end if;

  insert into public.teams (
    college_name, team_name, member1_name, member2_name, member3_name, member4_name,
    member_count, gmail_primary, gmail_secondary, phone_primary, phone_secondary,
    utr, payment_amount, screenshot_path, upload_token_hash
  ) values (
    p->>'college_name', p->>'team_name', p->>'member1_name',
    nullif(p->>'member2_name',''), nullif(p->>'member3_name',''), nullif(p->>'member4_name',''),
    v_member_count, p->>'gmail_primary', nullif(p->>'gmail_secondary',''),
    p->>'phone_primary', nullif(p->>'phone_secondary',''), p->>'utr',
    coalesce((p->>'payment_amount')::int,399), coalesce(p->>'screenshot_path','pending'),
    nullif(p->>'upload_token_hash','')
  ) returning team_id into v_team_id;
  return v_team_id;
end;
$$;
revoke all on function public.register_team(jsonb) from public, anon, authenticated;
grant execute on function public.register_team(jsonb) to service_role;

drop function if exists public.update_team_status(uuid, text, text);
create or replace function public.update_team_status(p_id uuid, p_status text, p_note text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_current text;
  v_max int;
  v_filled int;
begin
  if p_status not in ('pending','approved','rejected') then
    raise exception 'INVALID_STATUS' using errcode = '22023';
  end if;
  if p_status = 'rejected' and length(trim(coalesce(p_note,''))) = 0 then
    raise exception 'MISSING_NOTE' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(4815162342);
  select payment_status into v_current from public.teams where id = p_id for update;
  if not found then raise exception 'TEAM_NOT_FOUND' using errcode = 'P0002'; end if;
  if v_current = 'rejected' and p_status <> 'rejected' then
    select max_teams into v_max from public.app_settings where id = 1 for update;
    if not found then v_max := 20; end if;
    select count(*) into v_filled from public.teams
    where payment_status <> 'rejected'
      and not (payment_status = 'pending' and screenshot_uploaded = false and created_at < now() - interval '30 minutes');
    if v_filled >= v_max then raise exception 'SLOT_UNAVAILABLE' using errcode = 'P0001'; end if;
  end if;
  update public.teams set payment_status = p_status, admin_note = left(coalesce(p_note,''),1000) where id = p_id;
end;
$$;
revoke all on function public.update_team_status(uuid, text, text) from public, anon, authenticated;
grant execute on function public.update_team_status(uuid, text, text) to service_role;

-- Serialize capacity changes with registration so settings edits cannot race the final slot.
drop function if exists public.update_app_settings(int, boolean);
create or replace function public.update_app_settings(p_max_teams int, p_registration_open boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_max_teams not between 1 and 500 then raise exception 'INVALID_MAX_TEAMS' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(4815162342);
  insert into public.app_settings (id, max_teams, registration_open)
  values (1, p_max_teams, p_registration_open)
  on conflict (id) do update set max_teams = excluded.max_teams, registration_open = excluded.registration_open;
end;
$$;
revoke all on function public.update_app_settings(int, boolean) from public, anon, authenticated;
grant execute on function public.update_app_settings(int, boolean) to service_role;

-- One read-only snapshot gives pages an accurate first render and confirms the write RPC exists.
drop function if exists public.get_slot_info();
create function public.get_slot_info()
returns table(filled int, max_teams int, registration_open boolean, register_team_ready boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    (select count(*)::int from public.teams
      where payment_status <> 'rejected'
        and not (payment_status = 'pending' and screenshot_uploaded = false and created_at < now() - interval '30 minutes')),
    settings.max_teams,
    settings.registration_open,
    to_regprocedure('public.register_team(jsonb)') is not null
  from public.app_settings as settings
  where settings.id = 1
$$;
revoke all on function public.get_slot_info() from public, anon, authenticated;
grant execute on function public.get_slot_info() to service_role;

-- Bump EXPECTED_SCHEMA_VERSION in src/lib/schemaVersion.ts whenever this schema changes.
create or replace function public.schema_version()
returns integer
language sql
security definer
set search_path = public, pg_temp
as $$ select 3; $$;
revoke all on function public.schema_version() from public, anon, authenticated;
grant execute on function public.schema_version() to service_role;

notify pgrst, 'reload schema';
