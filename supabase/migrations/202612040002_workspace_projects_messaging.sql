create table if not exists public.workspace_projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  due_date date,
  status text not null default 'active'
    check (status in ('active', 'on_hold', 'completed')),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists workspace_projects_org_created_idx
  on public.workspace_projects(organization_id, created_at desc);

create table if not exists public.workspace_project_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null references public.workspace_projects(id) on delete cascade,
  employee_profile_id uuid not null references public.profiles(id) on delete cascade,
  assigned_by uuid not null references public.profiles(id),
  assigned_at timestamptz not null default now(),
  unique (project_id, employee_profile_id)
);

create index if not exists workspace_project_assignments_employee_idx
  on public.workspace_project_assignments(employee_profile_id, project_id);

create table if not exists public.workspace_messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  sender_profile_id uuid not null references public.profiles(id) on delete cascade,
  recipient_profile_id uuid not null references public.profiles(id) on delete cascade,
  subject text not null check (char_length(subject) between 2 and 150),
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint workspace_messages_not_self check (sender_profile_id <> recipient_profile_id)
);

create index if not exists workspace_messages_recipient_created_idx
  on public.workspace_messages(recipient_profile_id, created_at desc);
create index if not exists workspace_messages_sender_created_idx
  on public.workspace_messages(sender_profile_id, created_at desc);

create table if not exists public.workspace_announcements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  title text not null check (char_length(title) between 2 and 150),
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

create index if not exists workspace_announcements_org_created_idx
  on public.workspace_announcements(organization_id, created_at desc);

create or replace function public.create_workspace_project(
  p_title text,
  p_description text,
  p_due_date date,
  p_assignee_profile_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_project_id uuid;
  v_organization_id uuid := public.current_org_id();
begin
  if auth.uid() is null
    or not public.has_role(array['administrator', 'manager']::public.app_role[])
  then
    raise exception 'Only an active administrator or manager can create projects.'
      using errcode = '42501';
  end if;

  if v_organization_id is null then
    raise exception 'The account is not assigned to an active organisation.'
      using errcode = '42501';
  end if;

  if p_assignee_profile_ids is null
    or cardinality(p_assignee_profile_ids) = 0
    or exists (
      select 1
      from unnest(p_assignee_profile_ids) as assigned(profile_id)
      left join public.profiles p
        on p.id = assigned.profile_id
        and p.organization_id = v_organization_id
        and p.role = 'employee'
        and p.is_active = true
      left join public.employees e
        on e.profile_id = p.id
        and e.organization_id = v_organization_id
        and e.employment_status = 'active'
      where assigned.profile_id is null
        or p.id is null
        or e.profile_id is null
    )
  then
    raise exception 'Choose an active employee from your organisation.'
      using errcode = '22023';
  end if;

  insert into public.workspace_projects (
    organization_id, title, description, due_date, created_by
  )
  values (
    v_organization_id, trim(p_title), coalesce(trim(p_description), ''), p_due_date, auth.uid()
  )
  returning id into v_project_id;

  insert into public.workspace_project_assignments (
    organization_id, project_id, employee_profile_id, assigned_by
  )
  select v_organization_id, v_project_id, assigned.profile_id, auth.uid()
  from (select distinct unnest(p_assignee_profile_ids) as profile_id) assigned;

  return v_project_id;
end;
$$;

revoke all on function public.create_workspace_project(text, text, date, uuid[])
  from public, anon, authenticated;
grant execute on function public.create_workspace_project(text, text, date, uuid[]) to authenticated;

alter table public.workspace_projects enable row level security;
alter table public.workspace_project_assignments enable row level security;
alter table public.workspace_messages enable row level security;
alter table public.workspace_announcements enable row level security;

revoke all on public.workspace_projects, public.workspace_project_assignments,
  public.workspace_messages, public.workspace_announcements from anon, authenticated;

grant select on public.workspace_projects to authenticated;
grant select on public.workspace_project_assignments to authenticated;
grant select, insert on public.workspace_messages to authenticated;
grant update (read_at) on public.workspace_messages to authenticated;
grant select, insert on public.workspace_announcements to authenticated;

create policy "workspace_projects_assigned_or_management_select"
  on public.workspace_projects
  for select using (
    organization_id = public.current_org_id()
    and (
      public.has_role(array['administrator', 'manager', 'supervisor']::public.app_role[])
      or exists (
        select 1
        from public.workspace_project_assignments a
        where a.project_id = id
          and a.organization_id = public.current_org_id()
          and a.employee_profile_id = auth.uid()
      )
    )
  );

create policy "workspace_project_assignments_assignee_or_management_select"
  on public.workspace_project_assignments
  for select using (
    organization_id = public.current_org_id()
    and (
      employee_profile_id = auth.uid()
      or public.has_role(array['administrator', 'manager', 'supervisor']::public.app_role[])
    )
  );

drop policy if exists "profiles_employee_management_select" on public.profiles;
create policy "profiles_employee_management_select"
  on public.profiles
  for select using (
    organization_id = public.current_org_id()
    and role in ('administrator', 'manager', 'supervisor')
    and public.has_role(array['employee']::public.app_role[])
  );

create policy "workspace_messages_participant_select"
  on public.workspace_messages
  for select using (
    organization_id = public.current_org_id()
    and (sender_profile_id = auth.uid() or recipient_profile_id = auth.uid())
  );

create policy "workspace_messages_same_org_insert"
  on public.workspace_messages
  for insert with check (
    organization_id = public.current_org_id()
    and sender_profile_id = auth.uid()
    and exists (
      select 1
      from public.profiles recipient
      where recipient.id = recipient_profile_id
        and recipient.organization_id = public.current_org_id()
        and recipient.is_active = true
        and (
          public.has_role(array['administrator', 'manager', 'supervisor']::public.app_role[])
          or recipient.role in ('administrator', 'manager', 'supervisor')
        )
    )
  );

create policy "workspace_messages_recipient_read_update"
  on public.workspace_messages
  for update using (
    organization_id = public.current_org_id()
    and recipient_profile_id = auth.uid()
  )
  with check (
    organization_id = public.current_org_id()
    and recipient_profile_id = auth.uid()
  );

create policy "workspace_announcements_org_select"
  on public.workspace_announcements
  for select using (organization_id = public.current_org_id());

create policy "workspace_announcements_management_insert"
  on public.workspace_announcements
  for insert with check (
    organization_id = public.current_org_id()
    and created_by = auth.uid()
    and public.has_role(array['administrator', 'manager', 'supervisor']::public.app_role[])
  );
