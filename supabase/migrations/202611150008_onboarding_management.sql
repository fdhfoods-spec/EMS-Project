-- Priority 8: Employee Onboarding Management — self-read RLS & duplicate active email prevention
-- Apply after 202611150007_leave_management.sql
-- Do not modify previously applied migrations. Apply manually in Supabase SQL Editor.

-- -----------------------------------------------------------------------------
-- 1. Prevent duplicate active onboarding records for the same personal email
-- -----------------------------------------------------------------------------
create unique index if not exists onboarding_records_active_email_unique_idx
  on public.onboarding_records (lower(btrim(personal_email)))
  where status <> 'OFFER_DECLINED' and btrim(personal_email) <> '';

-- -----------------------------------------------------------------------------
-- 2. Employee self-read RLS for own onboarding record and onboarding events
--    (Write operations remain strictly server-controlled.)
-- -----------------------------------------------------------------------------
drop policy if exists "onboarding self read" on public.onboarding_records;
create policy "onboarding self read"
on public.onboarding_records for select
to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.profiles p
    where (p.auth_user_id = auth.uid() or p.id = auth.uid())
      and coalesce(p.employment_status, 'active') <> 'archived'
      and coalesce(p.account_status, 'active') <> 'disabled'
      and (
        onboarding_records.auth_user_id = auth.uid()
        or p.onboarding_id = onboarding_records.id
      )
  )
);

drop policy if exists "onboarding events self read" on public.onboarding_events;
create policy "onboarding events self read"
on public.onboarding_events for select
to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.onboarding_records r
    join public.profiles p
      on (p.auth_user_id = auth.uid() or p.id = auth.uid())
    where r.id = onboarding_events.onboarding_id
      and coalesce(p.employment_status, 'active') <> 'archived'
      and coalesce(p.account_status, 'active') <> 'disabled'
      and (
        r.auth_user_id = auth.uid()
        or p.onboarding_id = r.id
      )
  )
);
