-- Phase 3A security and reliability hardening
-- Apply after 202611150002_employee_id_sequence.sql
-- Do not expose service-role keys. Do not modify production data automatically.

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Audit log: append-only, service-role written, admin readable.
-- -----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  actor_role text,
  action text not null,
  target_type text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_created_at_idx
  on public.audit_logs (created_at desc);
create index if not exists audit_logs_target_idx
  on public.audit_logs (target_type, target_id, created_at desc);
create index if not exists audit_logs_actor_idx
  on public.audit_logs (actor_id, created_at desc);

alter table public.audit_logs enable row level security;

drop policy if exists "audit logs admin read" on public.audit_logs;
create policy "audit logs admin read"
on public.audit_logs for select
to authenticated
using (public.is_admin());

revoke all on table public.audit_logs from anon, authenticated;
grant select on table public.audit_logs to authenticated;

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'AUDIT_LOG_IMMUTABLE' using errcode = '42501';
end;
$$;

drop trigger if exists audit_logs_immutable_update on public.audit_logs;
create trigger audit_logs_immutable_update
before update or delete on public.audit_logs
for each row execute function public.prevent_audit_log_mutation();

create or replace function public.record_audit_log(
  p_actor_id uuid,
  p_actor_role text,
  p_action text,
  p_target_type text,
  p_target_id text,
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'AUDIT_LOG_WRITE_FORBIDDEN' using errcode = '42501';
  end if;

  insert into public.audit_logs (
    actor_id, actor_role, action, target_type, target_id, metadata
  ) values (
    p_actor_id,
    nullif(p_actor_role, ''),
    p_action,
    p_target_type,
    p_target_id,
    coalesce(p_metadata, '{}'::jsonb)
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.record_audit_log(uuid, text, text, text, text, jsonb) from public;
revoke all on function public.record_audit_log(uuid, text, text, text, text, jsonb) from anon, authenticated;
grant execute on function public.record_audit_log(uuid, text, text, text, text, jsonb) to service_role;

-- -----------------------------------------------------------------------------
-- Profile hardening: prevent self-service changes to admin-controlled fields.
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
    -- Explicit self-service allowlist. Only these profile fields may be changed by
    -- the authenticated employee on their own row. Add new self-service columns
    -- here deliberately; admin/HR-controlled fields must remain protected.
    if new.id is distinct from old.id
      or new.employee_id is distinct from old.employee_id
      or new.email is distinct from old.email
      or new.role is distinct from old.role
      or new.department is distinct from old.department
      or new.designation is distinct from old.designation
      or new.manager_id is distinct from old.manager_id
      or new.created_at is distinct from old.created_at
      or new.updated_at is distinct from old.updated_at
    then
      raise exception 'PROFILE_PROTECTED_FIELD_CHANGE_FORBIDDEN' using errcode = '42501';
    end if;

    -- updated_at is maintained by DB trigger; allow it to change alongside allowlisted fields.
    if (to_jsonb(new) - array['first_name','last_name','updated_at']) is distinct from
       (to_jsonb(old) - array['first_name','last_name','updated_at']) then
      raise exception 'PROFILE_PROTECTED_FIELD_CHANGE_FORBIDDEN' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_prevent_role_escalation on public.profiles;
drop trigger if exists profiles_prevent_protected_field_changes on public.profiles;
create trigger profiles_prevent_protected_field_changes
before update on public.profiles
for each row execute function public.prevent_profile_protected_field_changes();

-- Tighten profile self-update to own row; admin updates still allowed through RLS,
-- but protected fields are guarded by trigger above. Service-role bypasses RLS.
drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update"
on public.profiles for update
to authenticated
using (id = auth.uid() or public.is_admin())
with check (id = auth.uid() or public.is_admin());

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
  select role into v_actor_role from public.profiles where id = v_actor_id;

  if new.role is distinct from old.role then
    v_action := 'profile.role_changed';
    insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
    values (v_actor_id, coalesce(v_actor_role, case when coalesce(auth.role(),'') = 'service_role' then 'service_role' else 'system' end),
      v_action, 'profile', old.id::text,
      jsonb_build_object('old_role', old.role, 'new_role', new.role));
    return new;
  end if;

  insert into public.audit_logs(actor_id, actor_role, action, target_type, target_id, metadata)
  values (
    v_actor_id,
    coalesce(v_actor_role, case when coalesce(auth.role(),'') = 'service_role' then 'service_role' else 'system' end),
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

drop trigger if exists profiles_audit_changes on public.profiles;
create trigger profiles_audit_changes
after update on public.profiles
for each row execute function public.audit_profile_changes();

-- -----------------------------------------------------------------------------
-- Public offer RPCs: return safe DTO only (no full onboarding row).
-- -----------------------------------------------------------------------------
drop function if exists public.accept_onboarding_offer(text);
drop function if exists public.decline_onboarding_offer(text);

create or replace function public.accept_onboarding_offer(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_hash text := encode(digest(p_token, 'sha256'), 'hex');
  v_token public.onboarding_offer_tokens%rowtype;
  v_record public.onboarding_records%rowtype;
  v_manager_name text;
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
    -- idempotent: return safe DTO
    null;
  elsif v_token.revoked_at is not null or v_token.used_at is not null then
    raise exception 'OFFER_LINK_INACTIVE' using errcode = 'P0001';
  elsif v_token.expires_at <= now() then
    raise exception 'OFFER_LINK_EXPIRED' using errcode = 'P0001';
  elsif v_record.status <> 'OFFER_SENT' then
    raise exception 'OFFER_NOT_AWAITING_RESPONSE' using errcode = 'P0001';
  else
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

    insert into public.audit_logs (
      actor_id,
      actor_role,
      action,
      target_type,
      target_id,
      metadata
    )
    values (
      null,
      'public',
      'onboarding.offer.accepted',
      'onboarding_record',
      v_record.id::text,
      jsonb_build_object('source', 'public_offer')
    );
  end if;

  select nullif(trim(concat_ws(' ', p.first_name, p.last_name)), '')
  into v_manager_name
  from public.profiles p
  where p.id::text = v_record.manager_id
  limit 1;

  return jsonb_build_object(
    'fullName', v_record.full_name,
    'designation', v_record.designation,
    'department', v_record.department,
    'joiningDate', to_char(v_record.joining_date, 'YYYY-MM-DD'),
    'employmentType', v_record.employment_type,
    'status', v_record.status,
    'managerName', coalesce(v_manager_name, v_record.manager_name),
    'offer', jsonb_build_object(
      'templateId', v_record.offer_template_id,
      'content', v_record.offer_letter_content,
      'emailSubject', v_record.offer_email_subject,
      'emailMessage', v_record.offer_email_message,
      'sentAt', v_record.offer_sent_at
    ),
    'welcome', jsonb_build_object('sentAt', v_record.welcome_sent_at),
    'createdAt', v_record.created_at
  );
end;
$$;

create or replace function public.decline_onboarding_offer(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_hash text := encode(digest(p_token, 'sha256'), 'hex');
  v_token public.onboarding_offer_tokens%rowtype;
  v_record public.onboarding_records%rowtype;
  v_manager_name text;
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
    null;
  elsif v_token.revoked_at is not null or v_token.used_at is not null then
    raise exception 'OFFER_LINK_INACTIVE' using errcode = 'P0001';
  elsif v_token.expires_at <= now() then
    raise exception 'OFFER_LINK_EXPIRED' using errcode = 'P0001';
  elsif v_record.status <> 'OFFER_SENT' then
    raise exception 'OFFER_NOT_AWAITING_RESPONSE' using errcode = 'P0001';
  else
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

    insert into public.audit_logs (
      actor_id,
      actor_role,
      action,
      target_type,
      target_id,
      metadata
    )
    values (
      null,
      'public',
      'onboarding.offer.declined',
      'onboarding_record',
      v_record.id::text,
      jsonb_build_object('source', 'public_offer')
    );
  end if;

  select nullif(trim(concat_ws(' ', p.first_name, p.last_name)), '')
  into v_manager_name
  from public.profiles p
  where p.id::text = v_record.manager_id
  limit 1;

  return jsonb_build_object(
    'fullName', v_record.full_name,
    'designation', v_record.designation,
    'department', v_record.department,
    'joiningDate', to_char(v_record.joining_date, 'YYYY-MM-DD'),
    'employmentType', v_record.employment_type,
    'status', v_record.status,
    'managerName', coalesce(v_manager_name, v_record.manager_name),
    'offer', jsonb_build_object(
      'templateId', v_record.offer_template_id,
      'content', v_record.offer_letter_content,
      'emailSubject', v_record.offer_email_subject,
      'emailMessage', v_record.offer_email_message,
      'sentAt', v_record.offer_sent_at
    ),
    'welcome', jsonb_build_object('sentAt', v_record.welcome_sent_at),
    'createdAt', v_record.created_at
  );
end;
$$;

revoke all on function public.accept_onboarding_offer(text) from public;
revoke all on function public.decline_onboarding_offer(text) from public;
revoke all on function public.accept_onboarding_offer(text) from public, anon, authenticated;
revoke all on function public.decline_onboarding_offer(text) from public, anon, authenticated;
grant execute on function public.accept_onboarding_offer(text) to service_role;
grant execute on function public.decline_onboarding_offer(text) to service_role;

-- -----------------------------------------------------------------------------
-- Rate limiting for public endpoints (service-role managed).
-- -----------------------------------------------------------------------------
create table if not exists public.rate_limit_counters (
  key text primary key,
  window_started_at timestamptz not null,
  count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.rate_limit_counters enable row level security;
revoke all on table public.rate_limit_counters from anon, authenticated;

create or replace function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table(allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_window interval := make_interval(secs => greatest(p_window_seconds, 1));
  v_row public.rate_limit_counters%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'RATE_LIMIT_FORBIDDEN' using errcode = '42501';
  end if;

  insert into public.rate_limit_counters(key, window_started_at, count, updated_at)
  values (p_key, v_now, 0, v_now)
  on conflict (key) do nothing;

  select * into v_row
  from public.rate_limit_counters
  where key = p_key
  for update;

  if v_row.window_started_at + v_window <= v_now then
    v_row.window_started_at := v_now;
    v_row.count := 0;
  end if;

  if v_row.count < greatest(p_limit, 1) then
    v_row.count := v_row.count + 1;
    update public.rate_limit_counters
    set window_started_at = v_row.window_started_at,
        count = v_row.count,
        updated_at = v_now
    where key = p_key;
    return query select true, greatest(p_limit - v_row.count, 0), v_row.window_started_at + v_window;
  else
    update public.rate_limit_counters
    set window_started_at = v_row.window_started_at,
        count = v_row.count,
        updated_at = v_now
    where key = p_key;
    return query select false, 0, v_row.window_started_at + v_window;
  end if;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public;
revoke all on function public.consume_rate_limit(text, integer, integer) from anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

-- -----------------------------------------------------------------------------
-- First-admin bootstrap: trusted DB/service role only. No self-promotion path.
-- -----------------------------------------------------------------------------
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
  where id = p_user_id;

  if not found then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0001';
  end if;
end;
$$;

revoke all on function public.bootstrap_first_admin(uuid) from public;
revoke all on function public.bootstrap_first_admin(uuid) from anon, authenticated;
grant execute on function public.bootstrap_first_admin(uuid) to service_role;
-- Rollback considerations (manual, not auto-applied):
-- 1. Restore previous accept/decline_onboarding_offer definitions returning onboarding_records and prior grants.
-- 2. Restore profiles_prevent_role_escalation trigger/policy behavior from 001.
-- 3. Drop audit_logs, rate_limit_counters, and Phase 3A functions/triggers only if no dependent data/workflows rely on them.
-- 4. Re-grant public offer RPC execute to anon/authenticated only if app-layer mediation is removed intentionally.
-- 5. Do not remove existing admin role assignments; rollback must preserve current admin accounts.
