-- Orbit Employee Experience — Phase 2B onboarding schema
-- Apply with: supabase db push
-- The service-role key is used by server routes; clients never receive it.

create extension if not exists pgcrypto;

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

insert into public.departments (name)
values
  ('Engineering'),
  ('Design'),
  ('Product'),
  ('Marketing'),
  ('People')
on conflict (name) do nothing;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  employee_id text unique,
  first_name text not null default '',
  last_name text not null default '',
  email text not null,
  role text not null default 'employee'
    check (role in ('admin', 'manager', 'employee')),
  department text,
  designation text,
  manager_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.onboarding_records (
  id uuid primary key default gen_random_uuid(),
  employee_id text not null unique,
  full_name text not null,
  personal_email text not null,
  phone text not null default '',
  department text not null,
  designation text not null,
  joining_date date not null,
  role text not null default 'employee'
    check (role in ('admin', 'manager', 'employee')),
  employment_type text not null default 'full-time'
    check (employment_type in ('full-time', 'part-time', 'contract', 'intern')),
  manager_id text,
  manager_name text,
  status text not null default 'DRAFT'
    check (status in (
      'DRAFT',
      'OFFER_SENT',
      'OFFER_ACCEPTED',
      'OFFER_DECLINED',
      'WELCOME_SENT',
      'ACCOUNT_PENDING',
      'PROFILE_SETUP',
      'DIGITAL_ID_READY',
      'ACTIVE'
    )),
  offer_template_id text not null default 'classic'
    check (offer_template_id in ('classic', 'warm', 'concise')),
  offer_letter_content text not null default '',
  offer_email_subject text not null default '',
  offer_email_message text not null default '',
  offer_sent_at timestamptz,
  welcome_subject text not null default '',
  welcome_message text not null default '',
  welcome_sent_at timestamptz,
  accepted_at timestamptz,
  declined_at timestamptz,
  completed_at timestamptz,
  auth_user_id uuid references auth.users (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.onboarding_offer_tokens (
  id uuid primary key default gen_random_uuid(),
  onboarding_id uuid not null references public.onboarding_records (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  used_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.onboarding_events (
  id uuid primary key default gen_random_uuid(),
  onboarding_id uuid not null references public.onboarding_records (id) on delete cascade,
  event_type text not null,
  actor_id uuid references auth.users (id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.email_logs (
  id uuid primary key default gen_random_uuid(),
  onboarding_id uuid references public.onboarding_records (id) on delete cascade,
  kind text not null check (kind in ('offer', 'welcome', 'invite')),
  recipient text not null,
  subject text not null,
  status text not null check (status in ('sent', 'failed', 'preview')),
  provider_message_id text,
  error text,
  created_at timestamptz not null default now()
);

create index if not exists onboarding_records_status_idx
  on public.onboarding_records (status);
create index if not exists onboarding_records_updated_at_idx
  on public.onboarding_records (updated_at desc);
create index if not exists onboarding_offer_tokens_onboarding_id_idx
  on public.onboarding_offer_tokens (onboarding_id);
create index if not exists onboarding_offer_tokens_active_idx
  on public.onboarding_offer_tokens (token_hash)
  where revoked_at is null and used_at is null;
create index if not exists onboarding_events_onboarding_id_idx
  on public.onboarding_events (onboarding_id, created_at desc);
create index if not exists email_logs_onboarding_id_idx
  on public.email_logs (onboarding_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists onboarding_records_set_updated_at on public.onboarding_records;
create trigger onboarding_records_set_updated_at
before update on public.onboarding_records
for each row execute function public.set_updated_at();

create or replace function public.current_profile_role()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(public.current_profile_role() = 'admin', false);
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, email, first_name, last_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- A signed-in employee may update their own profile, but must never be able to
-- promote themselves. Service-role operations and direct database maintenance
-- (for example, creating the first admin in the SQL editor) remain allowed.
create or replace function public.prevent_profile_role_escalation()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.role is distinct from old.role
    and coalesce(auth.role(), '') <> 'service_role'
    and current_user not in ('postgres', 'supabase_admin')
    and not public.is_admin()
  then
    raise exception 'PROFILE_ROLE_CHANGE_FORBIDDEN' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_prevent_role_escalation on public.profiles;
create trigger profiles_prevent_role_escalation
before update on public.profiles
for each row execute function public.prevent_profile_role_escalation();

alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.onboarding_records enable row level security;
alter table public.onboarding_offer_tokens enable row level security;
alter table public.onboarding_events enable row level security;
alter table public.email_logs enable row level security;

drop policy if exists "departments read authenticated" on public.departments;
create policy "departments read authenticated"
on public.departments for select
to authenticated
using (true);

drop policy if exists "departments admin write" on public.departments;
create policy "departments admin write"
on public.departments for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "profiles self read" on public.profiles;
create policy "profiles self read"
on public.profiles for select
to authenticated
using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update"
on public.profiles for update
to authenticated
using (id = auth.uid() or public.is_admin())
with check (id = auth.uid() or public.is_admin());

drop policy if exists "profiles admin insert" on public.profiles;
create policy "profiles admin insert"
on public.profiles for insert
to authenticated
with check (public.is_admin());

drop policy if exists "profiles admin delete" on public.profiles;
create policy "profiles admin delete"
on public.profiles for delete
to authenticated
using (public.is_admin());

-- Onboarding writes go through the service-role server routes so status
-- transitions, token issuance, and audit events cannot be bypassed by a
-- browser client. Admins only get read access through RLS.
drop policy if exists "onboarding admin all" on public.onboarding_records;
drop policy if exists "onboarding admin read" on public.onboarding_records;
create policy "onboarding admin read"
on public.onboarding_records for select
to authenticated
using (public.is_admin());

drop policy if exists "offer tokens admin all" on public.onboarding_offer_tokens;
drop policy if exists "offer tokens admin read" on public.onboarding_offer_tokens;
create policy "offer tokens admin read"
on public.onboarding_offer_tokens for select
to authenticated
using (public.is_admin());

drop policy if exists "onboarding events admin all" on public.onboarding_events;
drop policy if exists "onboarding events admin read" on public.onboarding_events;
create policy "onboarding events admin read"
on public.onboarding_events for select
to authenticated
using (public.is_admin());

drop policy if exists "email logs admin all" on public.email_logs;
drop policy if exists "email logs admin read" on public.email_logs;
create policy "email logs admin read"
on public.email_logs for select
to authenticated
using (public.is_admin());

-- Public candidate responses go through security-definer RPCs. Raw tokens are
-- never stored; only their SHA-256 hashes are persisted.
create or replace function public.accept_onboarding_offer(p_token text)
returns public.onboarding_records
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_hash text := encode(digest(p_token, 'sha256'), 'hex');
  v_token public.onboarding_offer_tokens%rowtype;
  v_record public.onboarding_records%rowtype;
begin
  select * into v_token
  from public.onboarding_offer_tokens
  where token_hash = v_hash
  for update;

  if not found then
    raise exception 'OFFER_LINK_INVALID' using errcode = 'P0001';
  end if;

  select * into v_record
  from public.onboarding_records
  where id = v_token.onboarding_id
  for update;

  if not found then
    raise exception 'OFFER_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_record.status = 'OFFER_ACCEPTED' then
    return v_record;
  end if;

  if v_token.revoked_at is not null or v_token.used_at is not null then
    raise exception 'OFFER_LINK_INACTIVE' using errcode = 'P0001';
  end if;

  if v_token.expires_at <= now() then
    raise exception 'OFFER_LINK_EXPIRED' using errcode = 'P0001';
  end if;

  if v_record.status <> 'OFFER_SENT' then
    raise exception 'OFFER_NOT_AWAITING_RESPONSE' using errcode = 'P0001';
  end if;

  update public.onboarding_offer_tokens
  set used_at = now()
  where id = v_token.id;

  update public.onboarding_records
  set status = 'OFFER_ACCEPTED',
      accepted_at = now(),
      declined_at = null,
      updated_at = now()
  where id = v_record.id
  returning * into v_record;

  insert into public.onboarding_events (onboarding_id, event_type, metadata)
  values (
    v_record.id,
    'offer.accepted',
    jsonb_build_object('source', 'public_offer')
  );

  return v_record;
end;
$$;

create or replace function public.decline_onboarding_offer(p_token text)
returns public.onboarding_records
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_hash text := encode(digest(p_token, 'sha256'), 'hex');
  v_token public.onboarding_offer_tokens%rowtype;
  v_record public.onboarding_records%rowtype;
begin
  select * into v_token
  from public.onboarding_offer_tokens
  where token_hash = v_hash
  for update;

  if not found then
    raise exception 'OFFER_LINK_INVALID' using errcode = 'P0001';
  end if;

  select * into v_record
  from public.onboarding_records
  where id = v_token.onboarding_id
  for update;

  if not found then
    raise exception 'OFFER_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_record.status = 'OFFER_DECLINED' then
    return v_record;
  end if;

  if v_token.revoked_at is not null or v_token.used_at is not null then
    raise exception 'OFFER_LINK_INACTIVE' using errcode = 'P0001';
  end if;

  if v_token.expires_at <= now() then
    raise exception 'OFFER_LINK_EXPIRED' using errcode = 'P0001';
  end if;

  if v_record.status <> 'OFFER_SENT' then
    raise exception 'OFFER_NOT_AWAITING_RESPONSE' using errcode = 'P0001';
  end if;

  update public.onboarding_offer_tokens
  set used_at = now()
  where id = v_token.id;

  update public.onboarding_records
  set status = 'OFFER_DECLINED',
      declined_at = now(),
      accepted_at = null,
      updated_at = now()
  where id = v_record.id
  returning * into v_record;

  insert into public.onboarding_events (onboarding_id, event_type, metadata)
  values (
    v_record.id,
    'offer.declined',
    jsonb_build_object('source', 'public_offer')
  );

  return v_record;
end;
$$;

revoke all on function public.accept_onboarding_offer(text) from public;
revoke all on function public.decline_onboarding_offer(text) from public;
grant execute on function public.accept_onboarding_offer(text) to anon, authenticated;
grant execute on function public.decline_onboarding_offer(text) to anon, authenticated;
