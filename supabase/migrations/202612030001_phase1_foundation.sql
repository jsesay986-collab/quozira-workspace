create extension if not exists pgcrypto;

do $$ begin
  create type public.app_role as enum ('administrator', 'manager', 'supervisor', 'employee');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.employment_status as enum ('active', 'suspended', 'inactive');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete cascade,
  full_name text,
  avatar_url text,
  role public.app_role not null default 'employee',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists profiles_organization_id_idx on public.profiles(organization_id);
create index if not exists profiles_role_idx on public.profiles(role);

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  description text,
  manager_profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);
create index if not exists departments_org_idx on public.departments(organization_id);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  department_id uuid references public.departments(id) on delete cascade,
  name text not null,
  supervisor_profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, department_id, name)
);
create index if not exists teams_org_idx on public.teams(organization_id);
create index if not exists teams_department_idx on public.teams(department_id);

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  employee_id text not null,
  email text not null,
  job_title text,
  department_id uuid references public.departments(id) on delete set null,
  team_id uuid references public.teams(id) on delete set null,
  supervisor_profile_id uuid references public.profiles(id) on delete set null,
  employment_status public.employment_status not null default 'active',
  date_joined date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, employee_id),
  unique (organization_id, profile_id),
  unique (organization_id, email)
);
create index if not exists employees_org_idx on public.employees(organization_id);
create index if not exists employees_department_idx on public.employees(department_id);

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  role public.app_role not null,
  department_id uuid references public.departments(id) on delete set null,
  invited_by uuid not null references auth.users(id),
  status text not null default 'pending',
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  constraint invitations_status_check check (status in ('pending', 'accepted', 'expired', 'revoked')),
  unique (organization_id, email)
);
create index if not exists invitations_org_idx on public.invitations(organization_id);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_profile_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_org_created_idx on public.audit_logs(organization_id, created_at desc);

create or replace function public.current_profile()
returns public.profiles
language sql
stable
security definer
set search_path = public
as $$
  select p.* from public.profiles p where p.id = auth.uid();
$$;

create or replace function public.current_org_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id from public.profiles where id = auth.uid();
$$;

create or replace function public.has_role(roles public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and is_active = true
      and role = any(roles)
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role, is_active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    'employee',
    false
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.next_employee_id(org_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  next_number bigint;
begin
  select count(*) + 1 into next_number
  from public.employees
  where organization_id = org_id;
  return 'QZ-EMP-' || lpad(next_number::text, 4, '0');
end;
$$;

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.teams enable row level security;
alter table public.employees enable row level security;
alter table public.invitations enable row level security;
alter table public.audit_logs enable row level security;

create policy "organizations_members_select" on public.organizations
  for select using (id = public.current_org_id());

create policy "profiles_org_select" on public.profiles
  for select using (organization_id = public.current_org_id() or id = auth.uid());

create policy "profiles_self_update" on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid());

revoke update on public.profiles from authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;

create policy "departments_org_select" on public.departments
  for select using (organization_id = public.current_org_id());

create policy "departments_admin_manager_insert" on public.departments
  for insert with check (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager']::public.app_role[])
  );

create policy "departments_admin_manager_update" on public.departments
  for update using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager']::public.app_role[])
  );

create policy "teams_org_select" on public.teams
  for select using (organization_id = public.current_org_id());

create policy "teams_admin_manager_insert" on public.teams
  for insert with check (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager']::public.app_role[])
  );

create policy "teams_admin_manager_update" on public.teams
  for update using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager']::public.app_role[])
  );

create policy "employees_org_select" on public.employees
  for select using (organization_id = public.current_org_id());

create policy "employees_admin_manager_insert" on public.employees
  for insert with check (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager']::public.app_role[])
  );

create policy "employees_admin_manager_update" on public.employees
  for update using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager']::public.app_role[])
  );

create policy "invitations_admin_select" on public.invitations
  for select using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator']::public.app_role[])
  );

create policy "invitations_admin_insert" on public.invitations
  for insert with check (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator']::public.app_role[])
  );

create policy "invitations_admin_update" on public.invitations
  for update using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator']::public.app_role[])
  );

create policy "audit_logs_admin_select" on public.audit_logs
  for select using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator']::public.app_role[])
  );
