-- Phase 3B Architecture Fix: Decouple profiles from auth.users, unify employee ID sequence,
-- seed designations, and harden auth/profile linking without weakening RLS.
-- Apply after 202611150004_employee_management.sql
-- Do not modify previously applied migrations. Do not apply automatically.

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Decouple public.profiles.id from auth.users(id) via public.profiles.auth_user_id
--    Allows HR/Admin to create employee profiles before inviting auth accounts
--    while preserving 100% of existing profiles and auth relationships.
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists auth_user_id uuid references auth.users(id) on delete set null;

-- Backfill auth_user_id for all existing profiles linked by id = auth.users.id
update public.profiles p
set auth_user_id = p.id
where p.auth_user_id is null
  and exists (select 1 from auth.users u where u.id = p.id);

-- Drop the legacy FK constraint linking public.profiles(id) -> auth.users(id)
do $$
declare
  v_constraint text;
begin
  select con.conname into v_constraint
  from pg_constraint con
  join pg_class rel on rel.oid = con.conrelid
  join pg_namespace nsp on nsp.oid = rel.relnamespace
  where nsp.nspname = 'public'
    and rel.relname = 'profiles'
    and con.contype = 'f'
    and con.confrelid = 'auth.users'::regclass
    and array_length(con.conkey, 1) = 1
    and exists (
      select 1
      from pg_attribute att
      where att.attrelid = con.conrelid
        and att.attnum = con.conkey[1]
        and att.attname = 'id'
    );

  if v_constraint is not null then
    execute format('alter table public.profiles drop constraint %I', v_constraint);
  end if;
end;
$$;

-- Allow standalone employee profiles to auto-generate their primary key
alter table public.profiles
  alter column id set default gen_random_uuid();

-- Enforce 1:1 auth user linkage, unique non-empty email (case-insensitive), and 1:1 onboarding linkage
create unique index if not exists profiles_auth_user_id_unique_idx
  on public.profiles (auth_user_id)
  where auth_user_id is not null;

create unique index if not exists profiles_email_lower_unique_idx
  on public.profiles (lower(email))
  where email is not null and btrim(email) <> '';

create unique index if not exists profiles_onboarding_id_unique_idx
  on public.profiles (onboarding_id)
  where onboarding_id is not null;

-- -----------------------------------------------------------------------------
-- 2. Update auth helper functions, RLS policies, and triggers for auth_user_id
-- -----------------------------------------------------------------------------
create or replace function public.current_profile_role()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select role
  from public.profiles
  where (auth_user_id = auth.uid() or id = auth.uid())
    and coalesce(employment_status, 'active') <> 'archived'
    and coalesce(account_status, 'active') <> 'disabled'
  order by case when auth_user_id = auth.uid() then 0 else 1 end
  limit 1;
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

drop policy if exists "profiles self read" on public.profiles;
create policy "profiles self read"
on public.profiles for select
to authenticated
using (
  auth_user_id = auth.uid()
  or id = auth.uid()
  or public.is_admin()
);

drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update"
on public.profiles for update
to authenticated
using (
  auth_user_id = auth.uid()
  or id = auth.uid()
  or public.is_admin()
)
with check (
  auth_user_id = auth.uid()
  or id = auth.uid()
  or public.is_admin()
);

create or replace function public.prevent_profile_protected_field_changes()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_actor text := coalesce(auth.role(), '');
  v_is_admin boolean := false;
begin
  if v_actor = 'service_role'
     or current_user in ('postgres', 'supabase_admin', 'supabase_auth_admin') then
    return new;
  end if;

  v_is_admin := public.is_admin();

  if new.role is distinct from old.role and not v_is_admin then
    raise exception 'PROFILE_ROLE_CHANGE_FORBIDDEN' using errcode = '42501';
  end if;

  if not v_is_admin then
    if new.id is distinct from old.id
      or new.auth_user_id is distinct from old.auth_user_id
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

-- Update auth.users trigger so invitations link existing profiles instead of duplicating them
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_profile_id_text text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'employee_profile_id', '')), '');
  v_onboarding_id_text text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'onboarding_id', '')), '');
  v_target_profile_id uuid;
  v_uuid_regex constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  -- 1. Match explicitly referenced pre-created employee profile
  if v_profile_id_text is not null and v_profile_id_text ~* v_uuid_regex then
    select id into v_target_profile_id
    from public.profiles
    where id = v_profile_id_text::uuid
      and (auth_user_id is null or auth_user_id = new.id)
    limit 1;
  end if;

  -- 2. Match profile already linked to the same onboarding record
  if v_target_profile_id is null and v_onboarding_id_text is not null and v_onboarding_id_text ~* v_uuid_regex then
    select id into v_target_profile_id
    from public.profiles
    where onboarding_id = v_onboarding_id_text::uuid
      and (auth_user_id is null or auth_user_id = new.id)
    limit 1;
  end if;

  -- 3. Match unlinked profile by case-insensitive email
  if v_target_profile_id is null and new.email is not null and btrim(new.email) <> '' then
    select id into v_target_profile_id
    from public.profiles
    where lower(email) = lower(btrim(new.email))
      and (auth_user_id is null or auth_user_id = new.id)
    limit 1;
  end if;

  if v_target_profile_id is not null then
    update public.profiles
    set auth_user_id = new.id,
        account_status = case
          when account_status = 'pending' then 'invited'
          else account_status
        end,
        updated_at = now()
    where id = v_target_profile_id;
    return new;
  end if;

  -- 4. Otherwise create a minimal profile linked to the new auth user
  insert into public.profiles (id, auth_user_id, email, first_name, last_name)
  values (
    new.id,
    new.id,
    lower(coalesce(btrim(new.email), '')),
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', '')
  )
  on conflict (id) do update
    set auth_user_id = coalesce(public.profiles.auth_user_id, excluded.auth_user_id),
        updated_at = now();

  return new;
end;
$$;

-- Update audit trigger functions and first-admin bootstrap to resolve actor/user via auth_user_id
create or replace function public.audit_profile_changes()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := auth.uid();
  v_actor_role text;
  v_action text := 'profile.updated';
begin
  select role into v_actor_role
  from public.profiles
  where auth_user_id = v_actor_id or id = v_actor_id
  order by case when auth_user_id = v_actor_id then 0 else 1 end
  limit 1;

  if new.role is distinct from old.role then
    v_action := 'profile.role_changed';
    insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
    values (
      v_actor_id,
      coalesce(v_actor_role, case when coalesce(auth.role(), '') = 'service_role' then 'service_role' else 'system' end),
      v_action,
      'profile',
      old.id::text,
      jsonb_build_object('old_role', old.role, 'new_role', new.role)
    );
    return new;
  end if;

  insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
  values (
    v_actor_id,
    coalesce(v_actor_role, case when coalesce(auth.role(), '') = 'service_role' then 'service_role' else 'system' end),
    v_action,
    'profile',
    old.id::text,
    jsonb_build_object(
      'changed_fields', (
        select coalesce(jsonb_agg(key), '[]'::jsonb)
        from (
          select key from jsonb_each(to_jsonb(new)) n(key, value)
          join jsonb_each(to_jsonb(old)) o(key, value) using (key)
          where n.value is distinct from o.value
            and key not in ('updated_at')
        ) changed
      )
    )
  );
  return new;
end;
$$;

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
  select role into v_actor_role
  from public.profiles
  where auth_user_id = v_actor_id or id = v_actor_id
  order by case when auth_user_id = v_actor_id then 0 else 1 end
  limit 1;

  if tg_op = 'INSERT' then
    insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
    values (
      v_actor_id,
      coalesce(v_actor_role, case when coalesce(auth.role(), '') = 'service_role' then 'service_role' else 'system' end),
      'employee.created',
      'profile',
      new.id::text,
      jsonb_build_object('employee_id', new.employee_id, 'role', new.role)
    );
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.employment_status is distinct from old.employment_status then
      v_action := case
        when new.employment_status = 'archived' then 'employee.archived'
        when new.employment_status = 'inactive' then 'employee.deactivated'
        when new.employment_status = 'active' and old.employment_status in ('inactive', 'archived') then 'employee.activated'
        else 'employee.status_changed'
      end;
      insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
      values (
        v_actor_id,
        coalesce(v_actor_role, case when coalesce(auth.role(), '') = 'service_role' then 'service_role' else 'system' end),
        v_action,
        'profile',
        new.id::text,
        jsonb_build_object('old_status', old.employment_status, 'new_status', new.employment_status)
      );
    end if;

    if new.manager_id is distinct from old.manager_id then
      insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
      values (
        v_actor_id,
        coalesce(v_actor_role, case when coalesce(auth.role(), '') = 'service_role' then 'service_role' else 'system' end),
        'employee.manager_changed',
        'profile',
        new.id::text,
        jsonb_build_object('old_manager_id', old.manager_id, 'new_manager_id', new.manager_id)
      );
    end if;

    if new.department_id is distinct from old.department_id
       or new.designation_id is distinct from old.designation_id
       or new.department is distinct from old.department
       or new.designation is distinct from old.designation then
      insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
      values (
        v_actor_id,
        coalesce(v_actor_role, case when coalesce(auth.role(), '') = 'service_role' then 'service_role' else 'system' end),
        'employee.org_changed',
        'profile',
        new.id::text,
        jsonb_build_object(
          'old_department', old.department,
          'new_department', new.department,
          'old_designation', old.designation,
          'new_designation', new.designation
        )
      );
    end if;

    if new.account_status is distinct from old.account_status then
      insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
      values (
        v_actor_id,
        coalesce(v_actor_role, case when coalesce(auth.role(), '') = 'service_role' then 'service_role' else 'system' end),
        'employee.account_status_changed',
        'profile',
        new.id::text,
        jsonb_build_object('old_account_status', old.account_status, 'new_account_status', new.account_status)
      );
    end if;
  end if;

  return new;
end;
$$;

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
  select role into v_actor_role
  from public.profiles
  where auth_user_id = v_actor_id or id = v_actor_id
  order by case when auth_user_id = v_actor_id then 0 else 1 end
  limit 1;

  if tg_op = 'INSERT' then
    insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
    values (
      v_actor_id,
      coalesce(v_actor_role, case when coalesce(auth.role(), '') = 'service_role' then 'service_role' else 'system' end),
      'department.created',
      'department',
      new.id::text,
      jsonb_build_object('name', new.name)
    );
  elsif tg_op = 'UPDATE' then
    insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
    values (
      v_actor_id,
      coalesce(v_actor_role, case when coalesce(auth.role(), '') = 'service_role' then 'service_role' else 'system' end),
      'department.updated',
      'department',
      new.id::text,
      jsonb_build_object('name', new.name, 'is_active', new.is_active, 'head_profile_id', new.head_profile_id)
    );
  end if;
  return new;
end;
$$;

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
  select role into v_actor_role
  from public.profiles
  where auth_user_id = v_actor_id or id = v_actor_id
  order by case when auth_user_id = v_actor_id then 0 else 1 end
  limit 1;

  if tg_op = 'INSERT' then
    insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
    values (
      v_actor_id,
      coalesce(v_actor_role, case when coalesce(auth.role(), '') = 'service_role' then 'service_role' else 'system' end),
      'designation.created',
      'designation',
      new.id::text,
      jsonb_build_object('name', new.name, 'department_id', new.department_id)
    );
  elsif tg_op = 'UPDATE' then
    insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
    values (
      v_actor_id,
      coalesce(v_actor_role, case when coalesce(auth.role(), '') = 'service_role' then 'service_role' else 'system' end),
      'designation.updated',
      'designation',
      new.id::text,
      jsonb_build_object('name', new.name, 'is_active', new.is_active, 'department_id', new.department_id)
    );
  end if;
  return new;
end;
$$;

create or replace function public.bootstrap_first_admin(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'BOOTSTRAP_FORBIDDEN' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('orbit:first_admin_bootstrap'));

  if exists (select 1 from public.profiles where role = 'admin') then
    raise exception 'ADMIN_ALREADY_EXISTS' using errcode = 'P0001';
  end if;

  update public.profiles
  set role = 'admin'
  where auth_user_id = p_user_id or id = p_user_id;

  if not found then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0001';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Unified Employee ID Sequence (replaces divergent onboarding/profile sequences)
-- -----------------------------------------------------------------------------
create sequence if not exists public.employee_id_seq as integer minvalue 1;

do $$
declare
  v_max_profiles integer := 0;
  v_max_onboarding integer := 0;
  v_seq_onb integer := 0;
  v_seq_prof integer := 0;
  v_last integer;
  v_called boolean;
  v_highest integer := 0;
begin
  select coalesce(max(nullif(regexp_replace(employee_id, '\D', '', 'g'), '')::int), 0)
  into v_max_profiles
  from public.profiles;

  select coalesce(max(nullif(regexp_replace(employee_id, '\D', '', 'g'), '')::int), 0)
  into v_max_onboarding
  from public.onboarding_records;

  if to_regclass('public.onboarding_employee_id_seq') is not null then
    select last_value, is_called into v_last, v_called from public.onboarding_employee_id_seq;
    v_seq_onb := case when v_called then v_last else greatest(v_last - 1, 0) end;
  end if;

  if to_regclass('public.profile_employee_id_seq') is not null then
    select last_value, is_called into v_last, v_called from public.profile_employee_id_seq;
    v_seq_prof := case when v_called then v_last else greatest(v_last - 1, 0) end;
  end if;

  v_highest := greatest(v_max_profiles, v_max_onboarding, v_seq_onb, v_seq_prof, 0);
  perform setval('public.employee_id_seq', v_highest + 1, false);
end;
$$;

create or replace function public.next_employee_id()
returns text
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_candidate text;
begin
  perform pg_advisory_xact_lock(hashtext('orbit:employee_id_seq'));
  loop
    v_candidate := 'EMP' || lpad(nextval('public.employee_id_seq')::text, 3, '0');
    exit when not exists (select 1 from public.profiles where employee_id = v_candidate)
          and not exists (select 1 from public.onboarding_records where employee_id = v_candidate);
  end loop;
  return v_candidate;
end;
$$;

create or replace function public.reserve_employee_id(p_employee_id text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_numeric integer;
  v_current integer;
  v_is_called boolean;
  v_next integer;
begin
  v_numeric := nullif(regexp_replace(coalesce(p_employee_id, ''), '\D', '', 'g'), '')::int;
  if v_numeric is null then
    return;
  end if;

  perform pg_advisory_xact_lock(hashtext('orbit:employee_id_seq'));
  select last_value, is_called into v_current, v_is_called from public.employee_id_seq;
  v_next := case when v_is_called then v_current + 1 else v_current end;

  if v_numeric >= v_next then
    perform setval('public.employee_id_seq', v_numeric + 1, false);
  end if;
end;
$$;

-- Delegate legacy RPC wrappers to the single canonical sequence so no caller can diverge
create or replace function public.next_onboarding_employee_id()
returns text
language sql
volatile
security definer
set search_path = public, pg_temp
as $$
  select public.next_employee_id();
$$;

create or replace function public.reserve_onboarding_employee_id(p_employee_id text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  select public.reserve_employee_id(p_employee_id);
$$;

create or replace function public.next_profile_employee_id()
returns text
language sql
volatile
security definer
set search_path = public, pg_temp
as $$
  select public.next_employee_id();
$$;

create or replace function public.reserve_profile_employee_id(p_employee_id text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  select public.reserve_employee_id(p_employee_id);
$$;

alter table public.onboarding_records
  alter column employee_id set default public.next_employee_id();

revoke all on function public.next_employee_id() from public, anon, authenticated;
revoke all on function public.reserve_employee_id(text) from public, anon, authenticated;
revoke all on function public.next_onboarding_employee_id() from public, anon, authenticated;
revoke all on function public.reserve_onboarding_employee_id(text) from public, anon, authenticated;
revoke all on function public.next_profile_employee_id() from public, anon, authenticated;
revoke all on function public.reserve_profile_employee_id(text) from public, anon, authenticated;

grant execute on function public.next_employee_id() to service_role;
grant execute on function public.reserve_employee_id(text) to service_role;
grant execute on function public.next_onboarding_employee_id() to service_role;
grant execute on function public.reserve_onboarding_employee_id(text) to service_role;
grant execute on function public.next_profile_employee_id() to service_role;
grant execute on function public.reserve_profile_employee_id(text) to service_role;

-- -----------------------------------------------------------------------------
-- 4. Seed Standard Department-Scoped Designations & Backfill profiles.designation_id
-- -----------------------------------------------------------------------------
insert into public.designations (name, department_id, description, is_active)
select v.designation_name, d.id, v.description, true
from (
  values
    ('Engineering', 'Software Engineer', 'Builds and maintains application software.'),
    ('Engineering', 'Senior Software Engineer', 'Leads technical design and implementation.'),
    ('Engineering', 'Full Stack Developer', 'Works across frontend and backend systems.'),
    ('Engineering', 'Backend Engineer', 'Designs APIs, services, and data pipelines.'),
    ('Engineering', 'Frontend Engineer', 'Builds responsive web interfaces and UI systems.'),
    ('Engineering', 'DevOps Engineer', 'Manages cloud infrastructure, CI/CD, and reliability.'),
    ('Engineering', 'QA Engineer', 'Owns automated testing and release quality.'),
    ('Engineering', 'Engineering Manager', 'Leads engineering teams and delivery.'),
    ('Design', 'Product Designer', 'Designs end-to-end user experiences.'),
    ('Design', 'Senior Product Designer', 'Leads product design systems and craft.'),
    ('Design', 'UI/UX Designer', 'Designs user interfaces and interaction flows.'),
    ('Design', 'Design Lead', 'Guides design direction across products.'),
    ('Product', 'Product Manager', 'Defines product strategy and roadmap.'),
    ('Product', 'Senior Product Manager', 'Leads multi-team product initiatives.'),
    ('Product', 'Associate Product Manager', 'Supports product discovery and execution.'),
    ('Marketing', 'Content Strategist', 'Owns editorial and brand storytelling.'),
    ('Marketing', 'Growth Marketing Lead', 'Leads acquisition and lifecycle growth.'),
    ('Marketing', 'Marketing Manager', 'Executes campaigns and brand positioning.'),
    ('People', 'People Experience Lead', 'Leads workplace culture and people operations.'),
    ('People', 'HR Manager', 'Manages HR operations, compliance, and employee lifecycle.'),
    ('People', 'Talent Acquisition Specialist', 'Leads recruiting and candidate experience.')
) as v(department_name, designation_name, description)
join public.departments d on lower(d.name) = lower(v.department_name)
on conflict (name, department_id) do nothing;

-- Backfill designation_id on existing profiles where department & designation match
update public.profiles p
set designation_id = des.id
from public.designations des
where p.designation_id is null
  and p.designation is not null
  and lower(btrim(p.designation)) = lower(des.name)
  and (
    (p.department_id is not null and des.department_id = p.department_id)
    or (p.department_id is null and des.department_id is null)
  );
