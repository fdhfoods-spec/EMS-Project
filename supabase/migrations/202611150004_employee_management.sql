-- Phase 3B: Employee Management System schema
-- Apply after 202611150003_phase3a_security.sql
-- Do not modify previously applied migrations. Do not apply automatically.

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Departments: extend existing table for management
-- -----------------------------------------------------------------------------
alter table public.departments
  add column if not exists description text not null default '',
  add column if not exists head_profile_id uuid references public.profiles(id) on delete set null,
  add column if not exists is_active boolean not null default true,
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists departments_set_updated_at on public.departments;
create trigger departments_set_updated_at
before update on public.departments
for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Designations
-- -----------------------------------------------------------------------------
create table if not exists public.designations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  department_id uuid references public.departments(id) on delete restrict,
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name, department_id)
);

create index if not exists designations_department_idx on public.designations(department_id);
create index if not exists designations_active_idx on public.designations(is_active);

drop trigger if exists designations_set_updated_at on public.designations;
create trigger designations_set_updated_at
before update on public.designations
for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Profiles: complete employee profile fields
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists phone text not null default '',
  add column if not exists joining_date date,
  add column if not exists employment_type text not null default 'full-time',
  add column if not exists employment_status text not null default 'active',
  add column if not exists account_status text not null default 'pending',
  add column if not exists archived_at timestamptz,
  add column if not exists onboarding_id uuid references public.onboarding_records(id) on delete set null,
  add column if not exists avatar_url text not null default '',
  add column if not exists bio text not null default '',
  add column if not exists location text not null default '',
  add column if not exists work_mode text not null default 'office',
  add column if not exists department_id uuid references public.departments(id) on delete restrict,
  add column if not exists designation_id uuid references public.designations(id) on delete restrict;

do $$ begin
  alter table public.profiles
    add constraint profiles_employment_type_check
    check (employment_type in ('full-time','part-time','contract','intern'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.profiles
    add constraint profiles_employment_status_check
    check (employment_status in ('active','inactive','on_leave','archived'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.profiles
    add constraint profiles_account_status_check
    check (account_status in ('pending','invited','active','disabled'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.profiles
    add constraint profiles_work_mode_check
    check (work_mode in ('office','remote','hybrid'));
exception when duplicate_object then null; end $$;

create index if not exists profiles_department_id_idx on public.profiles(department_id);
create index if not exists profiles_designation_id_idx on public.profiles(designation_id);
create index if not exists profiles_manager_id_idx on public.profiles(manager_id);
create index if not exists profiles_employment_status_idx on public.profiles(employment_status);
create index if not exists profiles_account_status_idx on public.profiles(account_status);
create index if not exists profiles_onboarding_id_idx on public.profiles(onboarding_id);

-- Backfill department_id from existing department text
update public.profiles p
set department_id = d.id
from public.departments d
where p.department_id is null
  and p.department is not null
  and lower(p.department) = lower(d.name);

-- -----------------------------------------------------------------------------
-- Employee ID sequence for profiles (separate from onboarding, but coordinated)
-- -----------------------------------------------------------------------------
create sequence if not exists public.profile_employee_id_seq as integer minvalue 1;

do $$
declare
  v_max integer := 0;
  v_onb integer := 0;
begin
  select coalesce(max(nullif(regexp_replace(employee_id, '\D', '', 'g'), '')::int), 0)
  into v_max from public.profiles;
  select coalesce(max(nullif(regexp_replace(employee_id, '\D', '', 'g'), '')::int), 0)
  into v_onb from public.onboarding_records;
  perform setval('public.profile_employee_id_seq', greatest(v_max, v_onb, 0) + 1, false);
end;
$$;

create or replace function public.next_profile_employee_id()
returns text
language sql
volatile
security definer
set search_path = public, pg_temp
as $$
  select 'EMP' || lpad(nextval('public.profile_employee_id_seq')::text, 3, '0');
$$;

create or replace function public.reserve_profile_employee_id(p_employee_id text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_numeric integer;
  v_current integer;
begin
  v_numeric := nullif(regexp_replace(coalesce(p_employee_id, ''), '\D', '', 'g'), '')::int;
  if v_numeric is null then return; end if;
  select last_value into v_current from public.profile_employee_id_seq;
  if v_numeric >= v_current then
    perform setval('public.profile_employee_id_seq', v_numeric + 1, false);
  end if;
end;
$$;

revoke all on function public.next_profile_employee_id() from public;
revoke all on function public.reserve_profile_employee_id(text) from public;
revoke all on function public.next_profile_employee_id() from anon, authenticated;
revoke all on function public.reserve_profile_employee_id(text) from anon, authenticated;
grant execute on function public.next_profile_employee_id() to service_role;
grant execute on function public.reserve_profile_employee_id(text) to service_role;
-- -----------------------------------------------------------------------------
-- RLS: departments/designations/profiles for employee management
-- -----------------------------------------------------------------------------
alter table public.designations enable row level security;

drop policy if exists "designations read authenticated" on public.designations;
create policy "designations read authenticated"
on public.designations for select to authenticated using (true);

drop policy if exists "designations admin write" on public.designations;
create policy "designations admin write"
on public.designations for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Profiles: employees can read own profile and basic directory info; admins full.
drop policy if exists "profiles self read" on public.profiles;
create policy "profiles self read"
on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());

-- Directory read for authenticated employees (limited by column selection in app;
-- RLS allows row read; sensitive fields should be excluded by API layer).
drop policy if exists "profiles directory read" on public.profiles;
create policy "profiles directory read"
on public.profiles for select to authenticated
using (true);

drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update"
on public.profiles for update to authenticated
using (id = auth.uid() or public.is_admin())
with check (id = auth.uid() or public.is_admin());

drop policy if exists "profiles admin insert" on public.profiles;
create policy "profiles admin insert"
on public.profiles for insert to authenticated
with check (public.is_admin());

-- No hard delete; archival only. Admin delete kept for service-role maintenance if needed.
drop policy if exists "profiles admin delete" on public.profiles;
create policy "profiles admin delete"
on public.profiles for delete to authenticated
using (public.is_admin());

-- -----------------------------------------------------------------------------
-- Update protected field trigger to cover Phase 3B fields
-- -----------------------------------------------------------------------------
create or replace function public.prevent_profile_protected_field_changes()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_actor text := coalesce(auth.role(), '');
  v_is_admin boolean := false;
begin
  if v_actor = 'service_role' or current_user in ('postgres', 'supabase_admin') then
    return new;
  end if;

  v_is_admin := public.is_admin();

  if new.role is distinct from old.role and not v_is_admin then
    raise exception 'PROFILE_ROLE_CHANGE_FORBIDDEN' using errcode = '42501';
  end if;

  if not v_is_admin then
    if new.id is distinct from old.id
      or new.employee_id is distinct from old.employee_id
      or new.email is distinct from old.email
      or new.role is distinct from old.role
      or new.department is distinct from old.department
      or new.designation is distinct from old.designation
      or new.department_id is distinct from old.department_id
      or new.designation_id is distinct from old.designation_id
      or new.manager_id is distinct from old.manager_id
      or new.joining_date is distinct from old.joining_date
      or new.employment_type is distinct from old.employment_type
      or new.employment_status is distinct from old.employment_status
      or new.account_status is distinct from old.account_status
      or new.archived_at is distinct from old.archived_at
      or new.onboarding_id is distinct from old.onboarding_id
      or new.created_at is distinct from old.created_at
      or new.updated_at is distinct from old.updated_at
    then
      raise exception 'PROFILE_PROTECTED_FIELD_CHANGE_FORBIDDEN' using errcode = '42501';
    end if;

    -- Explicit self-service allowlist. Add new self-service columns here deliberately.
    if (to_jsonb(new) - array['first_name','last_name','phone','avatar_url','bio','location','updated_at']) is distinct from
       (to_jsonb(old) - array['first_name','last_name','phone','avatar_url','bio','location','updated_at']) then
      raise exception 'PROFILE_PROTECTED_FIELD_CHANGE_FORBIDDEN' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;
-- Replace overly broad directory policy with admin + self read; directory served via secure view/RPC.
drop policy if exists "profiles directory read" on public.profiles;
-- Secure directory view: exposes non-sensitive fields to authenticated users.
create or replace view public.employee_directory as
select
  p.id,
  p.employee_id,
  p.first_name,
  p.last_name,
  p.email,
  p.role,
  p.department,
  p.designation,
  p.department_id,
  p.designation_id,
  p.manager_id,
  p.joining_date,
  p.employment_type,
  p.employment_status,
  p.account_status,
  p.avatar_url,
  p.location,
  p.work_mode,
  p.created_at,
  p.updated_at
from public.profiles p
where p.employment_status <> 'archived';

grant select on public.employee_directory to authenticated;
-- -----------------------------------------------------------------------------
-- Audit hooks for employee management
-- -----------------------------------------------------------------------------
create or replace function public.audit_profile_admin_changes()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := auth.uid();
  v_actor_role text;
  v_action text;
begin
  select role into v_actor_role from public.profiles where id = v_actor_id;

  if tg_op = 'INSERT' then
    insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
    values (v_actor_id, coalesce(v_actor_role, case when coalesce(auth.role(),'')='service_role' then 'service_role' else 'system' end),
      'employee.created', 'profile', new.id::text,
      jsonb_build_object('employee_id', new.employee_id, 'email', new.email, 'role', new.role));
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.employment_status is distinct from old.employment_status then
      v_action := case
        when new.employment_status = 'archived' then 'employee.archived'
        when new.employment_status = 'inactive' then 'employee.deactivated'
        when new.employment_status = 'active' and old.employment_status in ('inactive','archived') then 'employee.activated'
        else 'employee.status_changed'
      end;
      insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
      values (v_actor_id, coalesce(v_actor_role, case when coalesce(auth.role(),'')='service_role' then 'service_role' else 'system' end),
        v_action, 'profile', new.id::text,
        jsonb_build_object('old_status', old.employment_status, 'new_status', new.employment_status));
    end if;

    if new.manager_id is distinct from old.manager_id then
      insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
      values (v_actor_id, coalesce(v_actor_role, case when coalesce(auth.role(),'')='service_role' then 'service_role' else 'system' end),
        'employee.manager_changed', 'profile', new.id::text,
        jsonb_build_object('old_manager_id', old.manager_id, 'new_manager_id', new.manager_id));
    end if;

    if new.department_id is distinct from old.department_id or new.designation_id is distinct from old.designation_id
       or new.department is distinct from old.department or new.designation is distinct from old.designation then
      insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
      values (v_actor_id, coalesce(v_actor_role, case when coalesce(auth.role(),'')='service_role' then 'service_role' else 'system' end),
        'employee.org_changed', 'profile', new.id::text,
        jsonb_build_object('old_department', old.department, 'new_department', new.department, 'old_designation', old.designation, 'new_designation', new.designation));
    end if;

    if new.account_status is distinct from old.account_status then
      insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
      values (v_actor_id, coalesce(v_actor_role, case when coalesce(auth.role(),'')='service_role' then 'service_role' else 'system' end),
        'employee.account_status_changed', 'profile', new.id::text,
        jsonb_build_object('old_account_status', old.account_status, 'new_account_status', new.account_status));
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_audit_admin_changes on public.profiles;
create trigger profiles_audit_admin_changes
after insert or update on public.profiles
for each row execute function public.audit_profile_admin_changes();
-- Remove directory view; directory will be served by authenticated server API selecting safe columns.
drop view if exists public.employee_directory;

-- -----------------------------------------------------------------------------
-- Department/designation audit
-- -----------------------------------------------------------------------------
create or replace function public.audit_department_changes()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := auth.uid();
  v_actor_role text;
begin
  select role into v_actor_role from public.profiles where id = v_actor_id;
  if tg_op = 'INSERT' then
    insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
    values (v_actor_id, coalesce(v_actor_role, case when coalesce(auth.role(),'')='service_role' then 'service_role' else 'system' end),
      'department.created', 'department', new.id::text, jsonb_build_object('name', new.name));
  elsif tg_op = 'UPDATE' then
    insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
    values (v_actor_id, coalesce(v_actor_role, case when coalesce(auth.role(),'')='service_role' then 'service_role' else 'system' end),
      'department.updated', 'department', new.id::text,
      jsonb_build_object('name', new.name, 'is_active', new.is_active, 'head_profile_id', new.head_profile_id));
  end if;
  return new;
end;
$$;

drop trigger if exists departments_audit_changes on public.departments;
create trigger departments_audit_changes
after insert or update on public.departments
for each row execute function public.audit_department_changes();

create or replace function public.audit_designation_changes()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := auth.uid();
  v_actor_role text;
begin
  select role into v_actor_role from public.profiles where id = v_actor_id;
  if tg_op = 'INSERT' then
    insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
    values (v_actor_id, coalesce(v_actor_role, case when coalesce(auth.role(),'')='service_role' then 'service_role' else 'system' end),
      'designation.created', 'designation', new.id::text, jsonb_build_object('name', new.name, 'department_id', new.department_id));
  elsif tg_op = 'UPDATE' then
    insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
    values (v_actor_id, coalesce(v_actor_role, case when coalesce(auth.role(),'')='service_role' then 'service_role' else 'system' end),
      'designation.updated', 'designation', new.id::text,
      jsonb_build_object('name', new.name, 'is_active', new.is_active, 'department_id', new.department_id));
  end if;
  return new;
end;
$$;

drop trigger if exists designations_audit_changes on public.designations;
create trigger designations_audit_changes
after insert or update on public.designations
for each row execute function public.audit_designation_changes();

-- Prevent hard delete of departments/designations referenced by profiles
create or replace function public.prevent_referenced_org_delete()
returns trigger
language plpgsql
as $$
begin
  if tg_table_name = 'departments' then
    if exists (select 1 from public.profiles where department_id = old.id) then
      raise exception 'DEPARTMENT_REFERENCED' using errcode = '23503';
    end if;
  elsif tg_table_name = 'designations' then
    if exists (select 1 from public.profiles where designation_id = old.id) then
      raise exception 'DESIGNATION_REFERENCED' using errcode = '23503';
    end if;
  end if;
  return old;
end;
$$;

drop trigger if exists departments_prevent_referenced_delete on public.departments;
create trigger departments_prevent_referenced_delete
before delete on public.departments
for each row execute function public.prevent_referenced_org_delete();

drop trigger if exists designations_prevent_referenced_delete on public.designations;
create trigger designations_prevent_referenced_delete
before delete on public.designations
for each row execute function public.prevent_referenced_org_delete();
-- Link onboarding records to profiles when account invited
create index if not exists onboarding_records_auth_user_id_idx on public.onboarding_records(auth_user_id);
create index if not exists onboarding_records_employee_id_idx on public.onboarding_records(employee_id);

-- Keep handle_new_user minimal/safe; profile completion happens via admin/service flows.
