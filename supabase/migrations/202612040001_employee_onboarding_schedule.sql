create table if not exists public.employee_schedules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  employee_profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  notes text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint employee_schedules_time_check check (ends_at > starts_at)
);

create index if not exists employee_schedules_employee_start_idx
  on public.employee_schedules(employee_profile_id, starts_at);
create index if not exists employee_schedules_org_start_idx
  on public.employee_schedules(organization_id, starts_at);

create or replace function public.current_org_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id
  from public.profiles
  where id = auth.uid()
    and is_active = true;
$$;

drop policy if exists "profiles_org_select" on public.profiles;
create policy "profiles_org_management_or_self_select"
  on public.profiles
  for select using (
    id = auth.uid()
    or (
      organization_id = public.current_org_id()
      and public.has_role(array['administrator', 'manager', 'supervisor']::public.app_role[])
    )
  );

drop policy if exists "employees_org_select" on public.employees;
create policy "employees_org_management_or_self_select"
  on public.employees
  for select using (
    organization_id = public.current_org_id()
    and (
      profile_id = auth.uid()
      or public.has_role(array['administrator', 'manager', 'supervisor']::public.app_role[])
    )
  );

drop policy if exists "departments_org_select" on public.departments;
create policy "departments_management_select"
  on public.departments
  for select using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager', 'supervisor']::public.app_role[])
  );

drop policy if exists "teams_org_select" on public.teams;
create policy "teams_management_select"
  on public.teams
  for select using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager', 'supervisor']::public.app_role[])
  );

alter table public.employee_schedules enable row level security;

create policy "employee_schedules_owner_or_management_select"
  on public.employee_schedules
  for select using (
    organization_id = public.current_org_id()
    and (
      employee_profile_id = auth.uid()
      or public.has_role(array['administrator', 'manager']::public.app_role[])
    )
  );

create policy "employee_schedules_management_insert"
  on public.employee_schedules
  for insert with check (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager']::public.app_role[])
    and exists (
      select 1
      from public.profiles p
      where p.id = employee_profile_id
        and p.organization_id = public.current_org_id()
    )
  );

create policy "employee_schedules_management_update"
  on public.employee_schedules
  for update using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager']::public.app_role[])
  )
  with check (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager']::public.app_role[])
    and exists (
      select 1
      from public.profiles p
      where p.id = employee_profile_id
        and p.organization_id = public.current_org_id()
    )
  );

create policy "employee_schedules_management_delete"
  on public.employee_schedules
  for delete using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager']::public.app_role[])
  );
