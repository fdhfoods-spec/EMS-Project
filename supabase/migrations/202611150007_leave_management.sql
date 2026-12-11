-- Priority 7.1: Leave Management schema, constraints, triggers, audit logging, and RLS policies
-- Apply after 202611150006_attendance_management.sql
-- Do not modify previously applied migrations. Apply manually in Supabase SQL Editor.

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Organization timezone & Mon-Sat working-day leave calculation helpers
-- -----------------------------------------------------------------------------
create or replace function public.get_org_timezone()
returns text
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare
  v_configured_tz text := nullif(btrim(current_setting('app.org_timezone', true)), '');
begin
  if v_configured_tz is not null
     and exists (select 1 from pg_timezone_names where name = v_configured_tz) then
    return v_configured_tz;
  end if;
  return 'Asia/Kolkata';
end;
$$;

create or replace function public.org_current_date()
returns date
language sql
stable
set search_path = public, pg_temp
as $$
  select (now() at time zone public.get_org_timezone())::date;
$$;

-- Working days are Monday (1) through Saturday (6); Sunday (7) is excluded.
create or replace function public.calculate_leave_days(
  p_start_date date,
  p_end_date date,
  p_duration_type text
)
returns numeric(5,1)
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_working_days integer;
begin
  if p_start_date is null or p_end_date is null then
    raise exception 'LEAVE_DATES_REQUIRED' using errcode = '22023';
  end if;

  if p_end_date < p_start_date then
    raise exception 'LEAVE_INVALID_DATE_RANGE' using errcode = '22023';
  end if;

  if extract(year from p_start_date) <> extract(year from p_end_date) then
    raise exception 'LEAVE_CROSS_YEAR_NOT_ALLOWED' using errcode = '22023';
  end if;

  if p_duration_type not in ('full_day', 'half_day') then
    raise exception 'LEAVE_INVALID_DURATION_TYPE' using errcode = '22023';
  end if;

  if p_duration_type = 'half_day' and p_start_date <> p_end_date then
    raise exception 'LEAVE_HALF_DAY_SINGLE_DATE_REQUIRED' using errcode = '22023';
  end if;

  select count(*)::integer
  into v_working_days
  from generate_series(p_start_date::timestamp, p_end_date::timestamp, interval '1 day') as gs(day_ts)
  where extract(isodow from gs.day_ts) <> 7;

  if v_working_days <= 0 then
    raise exception 'LEAVE_NO_WORKING_DAYS' using errcode = '22023';
  end if;

  if p_duration_type = 'half_day' then
    return 0.5;
  end if;

  return v_working_days::numeric(5,1);
end;
$$;

-- Overlap check:
-- - Disjoint date ranges do not overlap.
-- - Two half-day requests on the same date with opposite periods (first_half vs second_half) do not overlap.
-- - Any other date-range intersection overlaps.
create or replace function public.leave_requests_overlap(
  p_start_a date,
  p_end_a date,
  p_duration_a text,
  p_half_a text,
  p_start_b date,
  p_end_b date,
  p_duration_b text,
  p_half_b text
)
returns boolean
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if p_start_a > p_end_b or p_end_a < p_start_b then
    return false;
  end if;

  if p_duration_a = 'half_day'
     and p_duration_b = 'half_day'
     and p_start_a = p_start_b
     and p_end_a = p_end_b
     and p_half_a is not null
     and p_half_b is not null
     and p_half_a <> p_half_b then
    return false;
  end if;

  return true;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Leave types table (configurable defaults; no arbitrary silent balances)
-- -----------------------------------------------------------------------------
create table if not exists public.leave_types (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null unique,
  description text not null default '',
  default_days_per_year numeric(5,1) not null default 0,
  is_paid boolean not null default true,
  requires_balance boolean not null default true,
  allow_half_day boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint leave_types_code_format_check
    check (
      code = lower(btrim(code))
      and char_length(code) between 2 and 40
      and code ~ '^[a-z0-9_]+$'
    ),
  constraint leave_types_name_non_empty_check
    check (char_length(btrim(name)) between 2 and 80),
  constraint leave_types_default_days_check
    check (
      default_days_per_year >= 0
      and default_days_per_year <= 366
      and default_days_per_year * 2 = trunc(default_days_per_year * 2)
    ),
  constraint leave_types_unpaid_balance_consistency_check
    check (is_paid or not requires_balance)
);

create index if not exists leave_types_active_idx
  on public.leave_types (is_active, name);

drop trigger if exists leave_types_set_updated_at on public.leave_types;
create trigger leave_types_set_updated_at
before update on public.leave_types
for each row execute function public.set_updated_at();

create or replace function public.enforce_leave_type_integrity()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.id is distinct from old.id
     or new.code is distinct from old.code
     or new.created_at is distinct from old.created_at then
    raise exception 'LEAVE_TYPE_IDENTITY_IMMUTABLE' using errcode = '42501';
  end if;

  if new.requires_balance is distinct from old.requires_balance
     and exists (
       select 1
       from public.leave_requests lr
       where lr.leave_type_id = old.id
     ) then
    raise exception 'LEAVE_TYPE_BALANCE_MODE_IN_USE' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists leave_types_enforce_integrity on public.leave_types;
create trigger leave_types_enforce_integrity
before update on public.leave_types
for each row execute function public.enforce_leave_type_integrity();

-- Seed configurable default leave types without silently granting arbitrary balances.
-- Admins configure default_days_per_year and explicitly allocate per-employee balances.
insert into public.leave_types (
  code,
  name,
  description,
  default_days_per_year,
  is_paid,
  requires_balance,
  allow_half_day,
  is_active
)
values
  ('casual', 'Casual Leave', 'Short-term personal leave allocated by HR.', 0, true, true, true, true),
  ('sick', 'Sick Leave', 'Medical or health recovery leave allocated by HR.', 0, true, true, true, true),
  ('earned', 'Earned Leave', 'Planned annual or privilege leave allocated by HR.', 0, true, true, true, true),
  ('unpaid', 'Unpaid Leave', 'Leave without pay; does not consume a paid balance.', 0, false, false, true, true)
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- 3. Leave balances table (per employee, leave type, calendar year)
-- -----------------------------------------------------------------------------
create table if not exists public.leave_balances (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  leave_type_id uuid not null references public.leave_types(id) on delete restrict,
  year integer not null,
  allocated_days numeric(5,1) not null default 0,
  carried_forward_days numeric(5,1) not null default 0,
  used_days numeric(5,1) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint leave_balances_unique_profile_type_year
    unique (profile_id, leave_type_id, year),
  constraint leave_balances_year_check
    check (year between 2020 and 2100),
  constraint leave_balances_allocated_days_check
    check (
      allocated_days >= 0
      and allocated_days <= 366
      and allocated_days * 2 = trunc(allocated_days * 2)
    ),
  constraint leave_balances_carried_forward_days_check
    check (
      carried_forward_days >= 0
      and carried_forward_days <= 366
      and carried_forward_days * 2 = trunc(carried_forward_days * 2)
    ),
  constraint leave_balances_used_days_check
    check (
      used_days >= 0
      and used_days <= 366
      and used_days * 2 = trunc(used_days * 2)
    ),
  constraint leave_balances_no_negative_balance_check
    check (used_days <= allocated_days + carried_forward_days)
);

create index if not exists leave_balances_profile_year_idx
  on public.leave_balances (profile_id, year desc);

create index if not exists leave_balances_type_year_idx
  on public.leave_balances (leave_type_id, year desc);

drop trigger if exists leave_balances_set_updated_at on public.leave_balances;
create trigger leave_balances_set_updated_at
before update on public.leave_balances
for each row execute function public.set_updated_at();

-- Serialize direct balance edits with concurrent leave request submissions & approvals,
-- and protect used_days so it can ONLY be modified by leave_requests approval/cancellation triggers.
create or replace function public.enforce_leave_balance_integrity()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_allow_used_days_mutation boolean := (
    pg_trigger_depth() > 1
    and current_setting('app.leave_balance_internal_sync', true) = 'true'
  );
begin
  perform pg_advisory_xact_lock(hashtext('leave_profile:' || new.profile_id::text));

  if tg_op = 'INSERT' then
    if new.used_days <> 0 and not v_allow_used_days_mutation then
      raise exception 'LEAVE_USED_DAYS_SYSTEM_MANAGED' using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.id is distinct from old.id
       or new.profile_id is distinct from old.profile_id
       or new.leave_type_id is distinct from old.leave_type_id
       or new.year is distinct from old.year
       or new.created_at is distinct from old.created_at then
      raise exception 'LEAVE_BALANCE_IDENTITY_IMMUTABLE' using errcode = '42501';
    end if;

    if new.used_days is distinct from old.used_days and not v_allow_used_days_mutation then
      raise exception 'LEAVE_USED_DAYS_SYSTEM_MANAGED' using errcode = '42501';
    end if;
  end if;

  if new.used_days > (new.allocated_days + new.carried_forward_days) then
    raise exception 'LEAVE_NEGATIVE_BALANCE_FORBIDDEN' using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists leave_balances_enforce_integrity on public.leave_balances;
create trigger leave_balances_enforce_integrity
before insert or update on public.leave_balances
for each row execute function public.enforce_leave_balance_integrity();

-- -----------------------------------------------------------------------------
-- 4. Leave requests table & strict consistency constraints
-- -----------------------------------------------------------------------------
create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  leave_type_id uuid not null references public.leave_types(id) on delete restrict,
  start_date date not null,
  end_date date not null,
  duration_type text not null default 'full_day',
  half_day_period text,
  total_days numeric(5,1) not null,
  reason text not null default '',
  status text not null default 'pending',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  reviewer_comment text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint leave_requests_date_range_check
    check (end_date >= start_date),
  constraint leave_requests_same_calendar_year_check
    check (extract(year from start_date) = extract(year from end_date)),
  constraint leave_requests_duration_type_check
    check (duration_type in ('full_day', 'half_day')),
  constraint leave_requests_half_day_period_check
    check (half_day_period is null or half_day_period in ('first_half', 'second_half')),
  constraint leave_requests_total_days_check
    check (
      total_days > 0
      and total_days <= 366
      and total_days * 2 = trunc(total_days * 2)
    ),
  constraint leave_requests_duration_consistency_check
    check (
      (
        duration_type = 'full_day'
        and half_day_period is null
        and total_days >= 1
        and total_days = trunc(total_days)
      )
      or
      (
        duration_type = 'half_day'
        and half_day_period in ('first_half', 'second_half')
        and start_date = end_date
        and total_days = 0.5
      )
    ),
  constraint leave_requests_status_check
    check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  constraint leave_requests_review_consistency_check
    check (
      (status = 'pending' and reviewed_by is null and reviewed_at is null)
      or
      (status in ('approved', 'rejected') and reviewed_at is not null)
      or
      (status = 'cancelled')
    ),
  constraint leave_requests_reason_length_check
    check (char_length(reason) <= 1000),
  constraint leave_requests_reviewer_comment_length_check
    check (char_length(reviewer_comment) <= 1000)
);

create index if not exists leave_requests_profile_date_idx
  on public.leave_requests (profile_id, start_date desc, created_at desc);

create index if not exists leave_requests_status_created_idx
  on public.leave_requests (status, created_at desc);

create index if not exists leave_requests_active_overlap_idx
  on public.leave_requests (profile_id, start_date, end_date)
  where status in ('pending', 'approved');

drop trigger if exists leave_requests_set_updated_at on public.leave_requests;
create trigger leave_requests_set_updated_at
before update on public.leave_requests
for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. BEFORE INSERT trigger: server-side day calculation, anti-spoofing,
--    overlap prevention, and balance verification
-- -----------------------------------------------------------------------------
create or replace function public.enforce_leave_request_insert_integrity()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_actor text := coalesce(auth.role(), '');
  v_is_privileged boolean := (
    v_actor = 'service_role'
    or current_user in ('postgres', 'supabase_admin', 'supabase_auth_admin')
    or public.is_admin()
  );
  v_profile record;
  v_leave_type record;
  v_balance record;
  v_year integer;
  v_pending_days numeric(5,1) := 0;
  v_available_days numeric(5,1) := 0;
  v_actor_profile_id uuid;
  v_effective_reviewer_id uuid;
  v_other_admin_exists boolean := false;
begin
  -- Serialize all leave writes for this employee to prevent overlap and balance races.
  perform pg_advisory_xact_lock(hashtext('leave_profile:' || new.profile_id::text));

  -- Target profile must exist and be active (not archived or disabled).
  -- For non-privileged callers, also verify the profile belongs to auth.uid()
  -- before performing overlap or balance checks to prevent spoofing and oracle leaks.
  select id, auth_user_id, employment_status, account_status
  into v_profile
  from public.profiles
  where id = new.profile_id;

  if not found
     or coalesce(v_profile.employment_status, 'active') = 'archived'
     or coalesce(v_profile.account_status, 'active') = 'disabled' then
    raise exception 'LEAVE_PROFILE_INACTIVE' using errcode = '42501';
  end if;

  if not v_is_privileged
     and not (v_profile.auth_user_id = auth.uid() or v_profile.id = auth.uid()) then
    raise exception 'LEAVE_PROFILE_SPOOFING_FORBIDDEN' using errcode = '42501';
  end if;

  -- Leave type must exist and be active.
  select id, is_active, requires_balance, allow_half_day
  into v_leave_type
  from public.leave_types
  where id = new.leave_type_id;

  if not found or not v_leave_type.is_active then
    raise exception 'LEAVE_TYPE_INACTIVE' using errcode = '22023';
  end if;

  if new.duration_type = 'half_day' and not v_leave_type.allow_half_day then
    raise exception 'LEAVE_HALF_DAY_NOT_ALLOWED' using errcode = '22023';
  end if;

  if new.duration_type = 'full_day' and new.half_day_period is not null then
    raise exception 'LEAVE_FULL_DAY_MUST_NOT_SPECIFY_HALF_PERIOD' using errcode = '22023';
  end if;

  if new.duration_type = 'half_day'
     and (new.half_day_period is null or new.half_day_period not in ('first_half', 'second_half')) then
    raise exception 'LEAVE_HALF_DAY_PERIOD_REQUIRED' using errcode = '22023';
  end if;

  -- Always compute total_days authoritatively in PostgreSQL (Mon-Sat, excluding Sunday).
  -- Never trust client-supplied total_days for any caller.
  new.total_days := public.calculate_leave_days(
    new.start_date,
    new.end_date,
    new.duration_type
  );
  new.reason := coalesce(btrim(new.reason), '');
  new.reviewer_comment := coalesce(btrim(new.reviewer_comment), '');
  v_year := extract(year from new.start_date)::integer;

  if not v_is_privileged then
    -- Non-admins cannot spoof id, approval status, reviewer fields, or timestamps.
    new.id := gen_random_uuid();
    new.status := 'pending';
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.reviewer_comment := '';
    new.created_at := now();
    new.updated_at := new.created_at;
  else
    if new.status = 'pending' then
      new.reviewed_by := null;
      new.reviewed_at := null;
      new.reviewer_comment := '';
    elsif new.status in ('approved', 'rejected') then
      new.reviewed_at := coalesce(new.reviewed_at, now());
      if auth.uid() is not null then
        select p.id into v_actor_profile_id
        from public.profiles p
        where p.auth_user_id = auth.uid() or p.id = auth.uid()
        order by case when p.auth_user_id = auth.uid() then 0 else 1 end
        limit 1;
        new.reviewed_by := v_actor_profile_id;
      end if;

      v_effective_reviewer_id := coalesce(v_actor_profile_id, new.reviewed_by);

      if new.status = 'approved'
         and v_effective_reviewer_id is not null
         and v_effective_reviewer_id = new.profile_id then
        -- Prevent admin self-approval whenever another active, login-enabled admin exists.
        select exists (
          select 1
          from public.profiles p
          where p.role = 'admin'
            and p.id <> new.profile_id
            and p.auth_user_id is not null
            and coalesce(p.employment_status, 'active') <> 'archived'
            and coalesce(p.account_status, 'active') <> 'disabled'
        )
        into v_other_admin_exists;

        if v_other_admin_exists then
          raise exception 'LEAVE_SELF_APPROVAL_FORBIDDEN' using errcode = '42501';
        end if;
      end if;
    end if;
  end if;

  -- Prevent overlapping pending or approved leave for the same employee.
  if new.status in ('pending', 'approved') then
    if exists (
      select 1
      from public.leave_requests lr
      where lr.profile_id = new.profile_id
        and lr.status in ('pending', 'approved')
        and public.leave_requests_overlap(
          lr.start_date,
          lr.end_date,
          lr.duration_type,
          lr.half_day_period,
          new.start_date,
          new.end_date,
          new.duration_type,
          new.half_day_period
        )
    ) then
      raise exception 'LEAVE_OVERLAP_CONFLICT' using errcode = '23P01';
    end if;

    -- Verify sufficient balance for balance-tracked leave types.
    if v_leave_type.requires_balance then
      if new.status = 'approved' then
        select id, allocated_days, carried_forward_days, used_days
        into v_balance
        from public.leave_balances
        where profile_id = new.profile_id
          and leave_type_id = new.leave_type_id
          and year = v_year
        for update;
      else
        select id, allocated_days, carried_forward_days, used_days
        into v_balance
        from public.leave_balances
        where profile_id = new.profile_id
          and leave_type_id = new.leave_type_id
          and year = v_year;
      end if;

      if not found then
        raise exception 'LEAVE_INSUFFICIENT_BALANCE' using errcode = '23514';
      end if;

      select coalesce(sum(lr.total_days), 0)::numeric(5,1)
      into v_pending_days
      from public.leave_requests lr
      where lr.profile_id = new.profile_id
        and lr.leave_type_id = new.leave_type_id
        and lr.status = 'pending'
        and extract(year from lr.start_date)::integer = v_year;

      v_available_days :=
        (v_balance.allocated_days + v_balance.carried_forward_days)
        - v_balance.used_days
        - v_pending_days;

      if v_available_days < new.total_days then
        raise exception 'LEAVE_INSUFFICIENT_BALANCE' using errcode = '23514';
      end if;

      -- If an admin directly inserts an approved request, deduct balance atomically.
      if new.status = 'approved' then
        perform set_config('app.leave_balance_internal_sync', 'true', true);
        update public.leave_balances
        set used_days = used_days + new.total_days
        where id = v_balance.id;
        perform set_config('app.leave_balance_internal_sync', '', true);
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists leave_requests_enforce_insert_integrity on public.leave_requests;
create trigger leave_requests_enforce_insert_integrity
before insert on public.leave_requests
for each row execute function public.enforce_leave_request_insert_integrity();

-- -----------------------------------------------------------------------------
-- 6. BEFORE UPDATE trigger: strict state transitions, finalized immutability,
--    self-approval guard, and atomic balance deduction/restoration
-- -----------------------------------------------------------------------------
create or replace function public.enforce_leave_request_update_integrity()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_actor text := coalesce(auth.role(), '');
  v_is_privileged boolean := (
    v_actor = 'service_role'
    or current_user in ('postgres', 'supabase_admin', 'supabase_auth_admin')
    or public.is_admin()
  );
  v_leave_type record;
  v_balance record;
  v_year integer := extract(year from old.start_date)::integer;
  v_actor_profile_id uuid;
  v_effective_reviewer_id uuid;
  v_other_admin_exists boolean := false;
begin
  perform pg_advisory_xact_lock(hashtext('leave_profile:' || old.profile_id::text));

  -- Core request identity & terms are immutable after creation for all actors.
  if new.id is distinct from old.id
     or new.profile_id is distinct from old.profile_id
     or new.leave_type_id is distinct from old.leave_type_id
     or new.start_date is distinct from old.start_date
     or new.end_date is distinct from old.end_date
     or new.duration_type is distinct from old.duration_type
     or new.half_day_period is distinct from old.half_day_period
     or new.total_days is distinct from old.total_days
     or new.reason is distinct from old.reason
     or new.created_at is distinct from old.created_at then
    raise exception 'LEAVE_PROTECTED_FIELD_CHANGE_FORBIDDEN' using errcode = '42501';
  end if;

  new.reviewer_comment := coalesce(btrim(new.reviewer_comment), '');

  -- Non-admin employees can ONLY cancel their own currently pending request.
  if not v_is_privileged then
    if old.status <> 'pending' then
      raise exception 'LEAVE_REQUEST_FINALIZED' using errcode = '42501';
    end if;

    if new.reviewed_by is distinct from old.reviewed_by
       or new.reviewed_at is distinct from old.reviewed_at
       or new.reviewer_comment is distinct from old.reviewer_comment then
      raise exception 'LEAVE_PROTECTED_FIELD_CHANGE_FORBIDDEN' using errcode = '42501';
    end if;

    if new.status is distinct from 'cancelled' then
      raise exception 'LEAVE_ONLY_CANCEL_ALLOWED' using errcode = '42501';
    end if;

    if not exists (
      select 1
      from public.profiles p
      where p.id = old.profile_id
        and (p.auth_user_id = auth.uid() or p.id = auth.uid())
        and coalesce(p.employment_status, 'active') <> 'archived'
        and coalesce(p.account_status, 'active') <> 'disabled'
    ) then
      raise exception 'LEAVE_PROFILE_INACTIVE' using errcode = '42501';
    end if;

    return new;
  end if;

  -- Privileged/Admin transition rules:
  -- Rejected and cancelled requests are strictly immutable.
  if old.status in ('rejected', 'cancelled') then
    raise exception 'LEAVE_REQUEST_FINALIZED' using errcode = '42501';
  end if;

  -- No-op status check: block silent edits to already approved requests other than cancellation.
  if old.status = 'approved' and new.status is distinct from 'cancelled' then
    raise exception 'LEAVE_INVALID_STATUS_TRANSITION' using errcode = '42501';
  end if;

  if old.status = 'pending' and new.status not in ('approved', 'rejected', 'cancelled') then
    raise exception 'LEAVE_INVALID_STATUS_TRANSITION' using errcode = '42501';
  end if;

  -- Look up leave type for balance handling.
  select id, requires_balance
  into v_leave_type
  from public.leave_types
  where id = old.leave_type_id;

  -- Resolve acting admin profile id when running under an authenticated session.
  if auth.uid() is not null then
    select p.id into v_actor_profile_id
    from public.profiles p
    where p.auth_user_id = auth.uid() or p.id = auth.uid()
    order by case when p.auth_user_id = auth.uid() then 0 else 1 end
    limit 1;
  end if;

  v_effective_reviewer_id := coalesce(v_actor_profile_id, new.reviewed_by);

  -- Pending -> Approved
  if old.status = 'pending' and new.status = 'approved' then
    -- Prevent admin self-approval whenever another active, login-enabled admin exists.
    if v_effective_reviewer_id is not null and v_effective_reviewer_id = old.profile_id then
      select exists (
        select 1
        from public.profiles p
        where p.role = 'admin'
          and p.id <> old.profile_id
          and p.auth_user_id is not null
          and coalesce(p.employment_status, 'active') <> 'archived'
          and coalesce(p.account_status, 'active') <> 'disabled'
      )
      into v_other_admin_exists;

      if v_other_admin_exists then
        raise exception 'LEAVE_SELF_APPROVAL_FORBIDDEN' using errcode = '42501';
      end if;
    end if;

    -- Re-verify overlap against any other pending/approved request.
    if exists (
      select 1
      from public.leave_requests lr
      where lr.profile_id = old.profile_id
        and lr.id <> old.id
        and lr.status in ('pending', 'approved')
        and public.leave_requests_overlap(
          lr.start_date,
          lr.end_date,
          lr.duration_type,
          lr.half_day_period,
          old.start_date,
          old.end_date,
          old.duration_type,
          old.half_day_period
        )
    ) then
      raise exception 'LEAVE_OVERLAP_CONFLICT' using errcode = '23P01';
    end if;

    -- Atomic balance lock & deduction for balance-tracked leave types.
    if v_leave_type.requires_balance then
      select id, allocated_days, carried_forward_days, used_days
      into v_balance
      from public.leave_balances
      where profile_id = old.profile_id
        and leave_type_id = old.leave_type_id
        and year = v_year
      for update;

      if not found
         or ((v_balance.allocated_days + v_balance.carried_forward_days) - v_balance.used_days) < old.total_days then
        raise exception 'LEAVE_INSUFFICIENT_BALANCE' using errcode = '23514';
      end if;

      perform set_config('app.leave_balance_internal_sync', 'true', true);
      update public.leave_balances
      set used_days = used_days + old.total_days
      where id = v_balance.id;
      perform set_config('app.leave_balance_internal_sync', '', true);
    end if;

    new.reviewed_by := coalesce(v_actor_profile_id, new.reviewed_by);
    new.reviewed_at := now();
    return new;
  end if;

  -- Pending -> Rejected
  if old.status = 'pending' and new.status = 'rejected' then
    new.reviewed_by := coalesce(v_actor_profile_id, new.reviewed_by);
    new.reviewed_at := now();
    return new;
  end if;

  -- Approved -> Cancelled (admin revocation): atomically restore used balance.
  if old.status = 'approved' and new.status = 'cancelled' then
    if v_leave_type.requires_balance then
      select id, used_days
      into v_balance
      from public.leave_balances
      where profile_id = old.profile_id
        and leave_type_id = old.leave_type_id
        and year = v_year
      for update;

      if found then
        perform set_config('app.leave_balance_internal_sync', 'true', true);
        update public.leave_balances
        set used_days = greatest(0, used_days - old.total_days)
        where id = v_balance.id;
        perform set_config('app.leave_balance_internal_sync', '', true);
      end if;
    end if;

    new.reviewed_by := coalesce(v_actor_profile_id, new.reviewed_by, old.reviewed_by);
    new.reviewed_at := now();
    return new;
  end if;

  -- Pending -> Cancelled (by admin)
  new.reviewed_by := coalesce(v_actor_profile_id, new.reviewed_by);
  new.reviewed_at := now();
  return new;
end;
$$;

drop trigger if exists leave_requests_enforce_update_integrity on public.leave_requests;
create trigger leave_requests_enforce_update_integrity
before update on public.leave_requests
for each row execute function public.enforce_leave_request_update_integrity();

-- -----------------------------------------------------------------------------
-- 7. Immutable audit log triggers for leave requests and balances
-- -----------------------------------------------------------------------------
create or replace function public.audit_leave_request_changes()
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
    v_action := 'leave_request.created';
  elsif new.status is distinct from old.status then
    v_action := 'leave_request.' || new.status;
  else
    v_action := 'leave_request.updated';
  end if;

  insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
  values (
    v_actor_id,
    coalesce(v_actor_role, case when coalesce(auth.role(), '') = 'service_role' then 'service_role' else 'system' end),
    v_action,
    'leave_request',
    new.id::text,
    jsonb_build_object(
      'profile_id', new.profile_id,
      'leave_type_id', new.leave_type_id,
      'start_date', new.start_date,
      'end_date', new.end_date,
      'duration_type', new.duration_type,
      'half_day_period', new.half_day_period,
      'total_days', new.total_days,
      'status', new.status,
      'previous_status', case when tg_op = 'UPDATE' then old.status else null end,
      'reviewed_by', new.reviewed_by,
      'self_approved', (new.status = 'approved' and new.reviewed_by = new.profile_id)
    )
  );

  return new;
end;
$$;

drop trigger if exists leave_requests_audit_changes on public.leave_requests;
create trigger leave_requests_audit_changes
after insert or update on public.leave_requests
for each row execute function public.audit_leave_request_changes();

create or replace function public.audit_leave_balance_changes()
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

  insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
  values (
    v_actor_id,
    coalesce(v_actor_role, case when coalesce(auth.role(), '') = 'service_role' then 'service_role' else 'system' end),
    case when tg_op = 'INSERT' then 'leave_balance.created' else 'leave_balance.updated' end,
    'leave_balance',
    new.id::text,
    jsonb_build_object(
      'profile_id', new.profile_id,
      'leave_type_id', new.leave_type_id,
      'year', new.year,
      'allocated_days', new.allocated_days,
      'carried_forward_days', new.carried_forward_days,
      'used_days', new.used_days,
      'previous_used_days', case when tg_op = 'UPDATE' then old.used_days else null end
    )
  );

  return new;
end;
$$;

drop trigger if exists leave_balances_audit_changes on public.leave_balances;
create trigger leave_balances_audit_changes
after insert or update on public.leave_balances
for each row execute function public.audit_leave_balance_changes();

-- -----------------------------------------------------------------------------
-- 8. Row-Level Security (RLS) — default deny DELETE on all leave tables
-- -----------------------------------------------------------------------------

-- 8a. public.leave_types
alter table public.leave_types enable row level security;

drop policy if exists "leave_types active employee or admin read" on public.leave_types;
create policy "leave_types active employee or admin read"
on public.leave_types for select
to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.profiles p
    where (p.auth_user_id = auth.uid() or p.id = auth.uid())
      and coalesce(p.employment_status, 'active') <> 'archived'
      and coalesce(p.account_status, 'active') <> 'disabled'
  )
);

drop policy if exists "leave_types admin insert" on public.leave_types;
create policy "leave_types admin insert"
on public.leave_types for insert
to authenticated
with check (public.is_admin());

drop policy if exists "leave_types admin update" on public.leave_types;
create policy "leave_types admin update"
on public.leave_types for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- 8b. public.leave_balances
alter table public.leave_balances enable row level security;

drop policy if exists "leave_balances self or admin read" on public.leave_balances;
create policy "leave_balances self or admin read"
on public.leave_balances for select
to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.profiles p
    where p.id = leave_balances.profile_id
      and (p.auth_user_id = auth.uid() or p.id = auth.uid())
      and coalesce(p.employment_status, 'active') <> 'archived'
      and coalesce(p.account_status, 'active') <> 'disabled'
  )
);

drop policy if exists "leave_balances admin insert" on public.leave_balances;
create policy "leave_balances admin insert"
on public.leave_balances for insert
to authenticated
with check (public.is_admin());

drop policy if exists "leave_balances admin update" on public.leave_balances;
create policy "leave_balances admin update"
on public.leave_balances for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- 8c. public.leave_requests
alter table public.leave_requests enable row level security;

drop policy if exists "leave_requests self or admin read" on public.leave_requests;
create policy "leave_requests self or admin read"
on public.leave_requests for select
to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.profiles p
    where p.id = leave_requests.profile_id
      and (p.auth_user_id = auth.uid() or p.id = auth.uid())
      and coalesce(p.employment_status, 'active') <> 'archived'
      and coalesce(p.account_status, 'active') <> 'disabled'
  )
);

drop policy if exists "leave_requests self insert or admin insert" on public.leave_requests;
create policy "leave_requests self insert or admin insert"
on public.leave_requests for insert
to authenticated
with check (
  public.is_admin()
  or (
    status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and exists (
      select 1
      from public.profiles p
      where p.id = leave_requests.profile_id
        and (p.auth_user_id = auth.uid() or p.id = auth.uid())
        and coalesce(p.employment_status, 'active') <> 'archived'
        and coalesce(p.account_status, 'active') <> 'disabled'
    )
  )
);

drop policy if exists "leave_requests self cancel or admin update" on public.leave_requests;
create policy "leave_requests self cancel or admin update"
on public.leave_requests for update
to authenticated
using (
  public.is_admin()
  or (
    status = 'pending'
    and exists (
      select 1
      from public.profiles p
      where p.id = leave_requests.profile_id
        and (p.auth_user_id = auth.uid() or p.id = auth.uid())
        and coalesce(p.employment_status, 'active') <> 'archived'
        and coalesce(p.account_status, 'active') <> 'disabled'
    )
  )
)
with check (
  public.is_admin()
  or (
    status = 'cancelled'
    and reviewed_by is null
    and reviewed_at is null
    and exists (
      select 1
      from public.profiles p
      where p.id = leave_requests.profile_id
        and (p.auth_user_id = auth.uid() or p.id = auth.uid())
        and coalesce(p.employment_status, 'active') <> 'archived'
        and coalesce(p.account_status, 'active') <> 'disabled'
    )
  )
);

-- -----------------------------------------------------------------------------
-- 9. Explicit privilege hardening (defense-in-depth on top of RLS)
-- -----------------------------------------------------------------------------
revoke all on table public.leave_types, public.leave_balances, public.leave_requests from anon;
revoke delete, truncate on table public.leave_types, public.leave_balances, public.leave_requests from authenticated;
grant select, insert, update on table public.leave_types, public.leave_balances, public.leave_requests to authenticated;

revoke all on function public.get_org_timezone() from anon;
revoke all on function public.org_current_date() from anon;
revoke all on function public.calculate_leave_days(date, date, text) from anon;
revoke all on function public.leave_requests_overlap(date, date, text, text, date, date, text, text) from anon;
revoke all on function public.audit_leave_request_changes() from public, anon, authenticated;
revoke all on function public.audit_leave_balance_changes() from public, anon, authenticated;

grant execute on function public.get_org_timezone() to authenticated, service_role;
grant execute on function public.org_current_date() to authenticated, service_role;
grant execute on function public.calculate_leave_days(date, date, text) to authenticated, service_role;
grant execute on function public.leave_requests_overlap(date, date, text, text, date, date, text, text) to authenticated, service_role;
