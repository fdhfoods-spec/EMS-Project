create sequence if not exists public.onboarding_employee_id_seq as integer minvalue 1;

do $$
declare
  v_max integer;
begin
  select coalesce(max(nullif(regexp_replace(employee_id, '\D', '', 'g'), '')::int), 0)
  into v_max
  from public.onboarding_records;

  perform setval('public.onboarding_employee_id_seq', greatest(v_max + 1, 1), false);
end;
$$;

create or replace function public.next_onboarding_employee_id()
returns text
language sql
volatile
security definer
set search_path = public
as $$
  select 'EMP' || lpad(nextval('public.onboarding_employee_id_seq')::text, 3, '0');
$$;

create or replace function public.reserve_onboarding_employee_id(p_employee_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_numeric integer;
  v_current integer;
begin
  v_numeric := nullif(regexp_replace(coalesce(p_employee_id, ''), '\D', '', 'g'), '')::int;

  if v_numeric is null then
    return;
  end if;

  select last_value into v_current from public.onboarding_employee_id_seq;

  if v_numeric > v_current then
    perform setval('public.onboarding_employee_id_seq', v_numeric, true);
  end if;
end;
$$;

alter table public.onboarding_records
  alter column employee_id set default public.next_onboarding_employee_id();

revoke all on function public.next_onboarding_employee_id() from public;
revoke all on function public.reserve_onboarding_employee_id(text) from public;
grant execute on function public.next_onboarding_employee_id() to service_role;
grant execute on function public.reserve_onboarding_employee_id(text) to service_role;
