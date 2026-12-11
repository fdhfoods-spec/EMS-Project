-- Priority 6: Real Attendance Management schema, constraints, triggers, and RLS policies
-- Apply after 202611150005_employee_architecture_fix.sql
-- Do not modify previously applied migrations. Apply manually in Supabase SQL Editor.

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Attendance logs table & strict consistency constraints
-- -----------------------------------------------------------------------------
create table if not exists public.attendance_logs (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  work_date date not null,
  check_in_at timestamptz not null default now(),
  check_out_at timestamptz,
  total_minutes integer,
  work_mode text not null default 'office',
  source text not null default 'web',
  status text not null default 'checked_in',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_logs_work_mode_check
    check (work_mode in ('office', 'remote', 'hybrid')),
  constraint attendance_logs_source_check
    check (source in ('web', 'admin')),
  constraint attendance_logs_status_check
    check (status in ('checked_in', 'checked_out')),
  constraint attendance_logs_checkout_after_checkin_check
    check (check_out_at is null or check_out_at >= check_in_at),
  constraint attendance_logs_total_minutes_non_negative_check
    check (total_minutes is null or total_minutes >= 0),
  constraint attendance_logs_status_checkout_consistency_check
    check (
      (status = 'checked_in' and check_out_at is null and total_minutes is null)
      or
      (status = 'checked_out' and check_out_at is not null and total_minutes is not null)
    )
);

-- Prevent duplicate / concurrent open check-ins per employee
create unique index if not exists attendance_logs_one_open_shift_per_employee_idx
  on public.attendance_logs (profile_id)
  where check_out_at is null;

create index if not exists attendance_logs_profile_work_date_idx
  on public.attendance_logs (profile_id, work_date desc, check_in_at desc);

create index if not exists attendance_logs_work_date_idx
  on public.attendance_logs (work_date desc, check_in_at desc);

-- Maintain updated_at automatically
drop trigger if exists attendance_logs_set_updated_at on public.attendance_logs;
create trigger attendance_logs_set_updated_at
before update on public.attendance_logs
for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. BEFORE INSERT trigger: enforce DB-generated identity, timestamps & work_date
-- -----------------------------------------------------------------------------
create or replace function public.enforce_attendance_insert_integrity()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_actor text := coalesce(auth.role(), '');
  v_configured_tz text := nullif(btrim(current_setting('app.org_timezone', true)), '');
  v_org_tz text := 'Asia/Kolkata';
begin
  if v_configured_tz is not null
     and exists (select 1 from pg_timezone_names where name = v_configured_tz) then
    v_org_tz := v_configured_tz;
  end if;

  if v_actor = 'service_role'
     or current_user in ('postgres', 'supabase_admin', 'supabase_auth_admin')
     or public.is_admin() then
    if new.check_in_at is null then
      new.check_in_at := now();
    end if;
    if new.work_date is null then
      new.work_date := (new.check_in_at at time zone v_org_tz)::date;
    end if;
    if new.status = 'checked_out' and new.check_out_at is not null then
      new.total_minutes := greatest(
        0,
        floor(extract(epoch from (new.check_out_at - new.check_in_at)) / 60)::integer
      );
    end if;
    return new;
  end if;

  -- Non-admins cannot spoof id, work_date, check_in_at, created_at, updated_at,
  -- pre-completed shifts, or admin source. Valid work_mode and notes are preserved.
  new.id := gen_random_uuid();
  new.check_in_at := now();
  new.work_date := (new.check_in_at at time zone v_org_tz)::date;
  new.check_out_at := null;
  new.total_minutes := null;
  new.status := 'checked_in';
  new.source := 'web';
  new.notes := coalesce(btrim(new.notes), '');
  new.created_at := new.check_in_at;
  new.updated_at := new.check_in_at;

  return new;
end;
$$;

drop trigger if exists attendance_logs_enforce_insert_integrity on public.attendance_logs;
create trigger attendance_logs_enforce_insert_integrity
before insert on public.attendance_logs
for each row execute function public.enforce_attendance_insert_integrity();

-- -----------------------------------------------------------------------------
-- 3. BEFORE UPDATE trigger: checkout-only for employees, DB-computed duration
-- -----------------------------------------------------------------------------
create or replace function public.prevent_attendance_history_tampering()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_actor text := coalesce(auth.role(), '');
begin
  if v_actor = 'service_role'
     or current_user in ('postgres', 'supabase_admin', 'supabase_auth_admin')
     or public.is_admin() then
    -- Keep total_minutes consistent whenever admins correct shift timestamps.
    if new.status = 'checked_out' and new.check_out_at is not null then
      new.total_minutes := greatest(
        0,
        floor(extract(epoch from (new.check_out_at - new.check_in_at)) / 60)::integer
      );
    elsif new.status = 'checked_in' then
      new.check_out_at := null;
      new.total_minutes := null;
    end if;
    return new;
  end if;

  -- Non-admins cannot modify already checked-out (historical) rows.
  if old.check_out_at is not null or old.status <> 'checked_in' then
    raise exception 'ATTENDANCE_HISTORY_IMMUTABLE' using errcode = '42501';
  end if;

  -- Non-admins cannot alter identity, date, check-in time, work mode, source, or created_at.
  if new.id is distinct from old.id
     or new.profile_id is distinct from old.profile_id
     or new.work_date is distinct from old.work_date
     or new.check_in_at is distinct from old.check_in_at
     or new.work_mode is distinct from old.work_mode
     or new.source is distinct from old.source
     or new.created_at is distinct from old.created_at then
    raise exception 'ATTENDANCE_PROTECTED_FIELD_CHANGE_FORBIDDEN' using errcode = '42501';
  end if;

  -- Non-admin updates must strictly be a checkout transition.
  if new.status is distinct from 'checked_out' or new.check_out_at is null then
    raise exception 'ATTENDANCE_ONLY_CHECKOUT_ALLOWED' using errcode = '42501';
  end if;

  -- Always compute checkout timestamp and total_minutes from database time,
  -- never trusting client-supplied timestamps or duration values.
  new.check_out_at := greatest(now(), old.check_in_at);
  new.status := 'checked_out';
  new.total_minutes := greatest(
    0,
    floor(extract(epoch from (new.check_out_at - old.check_in_at)) / 60)::integer
  );

  return new;
end;
$$;

drop trigger if exists attendance_logs_prevent_tampering on public.attendance_logs;
create trigger attendance_logs_prevent_tampering
before update on public.attendance_logs
for each row execute function public.prevent_attendance_history_tampering();

-- -----------------------------------------------------------------------------
-- 4. Row-Level Security (RLS)
-- -----------------------------------------------------------------------------
alter table public.attendance_logs enable row level security;

drop policy if exists "attendance_logs self or admin read" on public.attendance_logs;
create policy "attendance_logs self or admin read"
on public.attendance_logs for select
to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.profiles p
    where p.id = attendance_logs.profile_id
      and (p.auth_user_id = auth.uid() or p.id = auth.uid())
      and coalesce(p.employment_status, 'active') <> 'archived'
      and coalesce(p.account_status, 'active') <> 'disabled'
  )
);

drop policy if exists "attendance_logs self insert" on public.attendance_logs;
create policy "attendance_logs self insert"
on public.attendance_logs for insert
to authenticated
with check (
  public.is_admin()
  or (
    source = 'web'
    and status = 'checked_in'
    and check_out_at is null
    and total_minutes is null
    and exists (
      select 1
      from public.profiles p
      where p.id = attendance_logs.profile_id
        and (p.auth_user_id = auth.uid() or p.id = auth.uid())
        and coalesce(p.employment_status, 'active') <> 'archived'
        and coalesce(p.account_status, 'active') <> 'disabled'
    )
  )
);

drop policy if exists "attendance_logs self checkout or admin update" on public.attendance_logs;
create policy "attendance_logs self checkout or admin update"
on public.attendance_logs for update
to authenticated
using (
  public.is_admin()
  or (
    status = 'checked_in'
    and check_out_at is null
    and exists (
      select 1
      from public.profiles p
      where p.id = attendance_logs.profile_id
        and (p.auth_user_id = auth.uid() or p.id = auth.uid())
        and coalesce(p.employment_status, 'active') <> 'archived'
        and coalesce(p.account_status, 'active') <> 'disabled'
    )
  )
)
with check (
  public.is_admin()
  or (
    status = 'checked_out'
    and check_out_at is not null
    and total_minutes is not null
    and source = 'web'
    and exists (
      select 1
      from public.profiles p
      where p.id = attendance_logs.profile_id
        and (p.auth_user_id = auth.uid() or p.id = auth.uid())
        and coalesce(p.employment_status, 'active') <> 'archived'
        and coalesce(p.account_status, 'active') <> 'disabled'
    )
  )
);
