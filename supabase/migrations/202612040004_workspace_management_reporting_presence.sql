alter table public.workspace_projects
  add column if not exists manager_profile_id uuid
  references public.profiles(id) on delete set null;

update public.workspace_projects project
set manager_profile_id = project.created_by
from public.profiles manager
where project.manager_profile_id is null
  and manager.id = project.created_by
  and manager.organization_id = project.organization_id
  and manager.is_active = true
  and manager.role in ('manager', 'supervisor');

alter table public.workspace_announcements
  add column if not exists updated_at timestamptz not null default now();

alter table public.workspace_messages
  add column if not exists reply_to uuid
  references public.workspace_messages(id) on delete set null;

create index if not exists workspace_projects_manager_idx
  on public.workspace_projects(manager_profile_id);
create index if not exists workspace_messages_reply_to_idx
  on public.workspace_messages(reply_to);

drop function if exists public.create_workspace_project(text, text, date, uuid[]);
create function public.create_workspace_project(
  p_title text,
  p_description text,
  p_due_date date,
  p_assignee_profile_ids uuid[],
  p_manager_profile_id uuid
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

  if p_manager_profile_id is null or not exists (
    select 1
    from public.profiles manager
    where manager.id = p_manager_profile_id
      and manager.organization_id = v_organization_id
      and manager.is_active = true
      and manager.role in ('manager', 'supervisor')
  ) then
    raise exception 'Choose an active manager in your organisation for this project.'
      using errcode = '22023';
  end if;

  if p_assignee_profile_ids is null
    or cardinality(p_assignee_profile_ids) = 0
    or cardinality(p_assignee_profile_ids) > 500
    or exists (
      select 1
      from unnest(p_assignee_profile_ids) as assigned(profile_id)
      left join public.profiles employee
        on employee.id = assigned.profile_id
        and employee.organization_id = v_organization_id
        and employee.role = 'employee'
        and employee.is_active = true
      left join public.employees employee_record
        on employee_record.profile_id = employee.id
        and employee_record.organization_id = v_organization_id
        and employee_record.employment_status = 'active'
      where assigned.profile_id is null
        or employee.id is null
        or employee_record.profile_id is null
    )
  then
    raise exception 'Choose active employees from your organisation.'
      using errcode = '22023';
  end if;

  insert into public.workspace_projects (
    organization_id, title, description, due_date, created_by, manager_profile_id
  )
  values (
    v_organization_id,
    trim(p_title),
    coalesce(trim(p_description), ''),
    p_due_date,
    auth.uid(),
    p_manager_profile_id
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

drop function if exists public.update_workspace_project(uuid, text, text, date, text, uuid[]);
create function public.update_workspace_project(
  p_project_id uuid,
  p_title text,
  p_description text,
  p_due_date date,
  p_status text,
  p_assignee_profile_ids uuid[],
  p_manager_profile_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_organization_id uuid := public.current_org_id();
begin
  if auth.uid() is null
    or not public.has_role(array['administrator', 'manager']::public.app_role[])
  then
    raise exception 'Only an active administrator or manager can edit projects.'
      using errcode = '42501';
  end if;

  if v_organization_id is null then
    raise exception 'The account is not assigned to an active organisation.'
      using errcode = '42501';
  end if;

  if p_status not in ('active', 'on_hold', 'completed') then
    raise exception 'Choose a valid project status.'
      using errcode = '22023';
  end if;

  if p_manager_profile_id is null or not exists (
    select 1
    from public.profiles manager
    where manager.id = p_manager_profile_id
      and manager.organization_id = v_organization_id
      and manager.is_active = true
      and manager.role in ('manager', 'supervisor')
  ) then
    raise exception 'Choose an active manager in your organisation for this project.'
      using errcode = '22023';
  end if;

  if p_assignee_profile_ids is null
    or cardinality(p_assignee_profile_ids) > 500
    or exists (
      select 1
      from unnest(p_assignee_profile_ids) as assigned(profile_id)
      left join public.profiles employee
        on employee.id = assigned.profile_id
        and employee.organization_id = v_organization_id
        and employee.role = 'employee'
        and employee.is_active = true
      left join public.employees employee_record
        on employee_record.profile_id = employee.id
        and employee_record.organization_id = v_organization_id
        and employee_record.employment_status = 'active'
      where assigned.profile_id is null
        or employee.id is null
        or employee_record.profile_id is null
    )
  then
    raise exception 'Choose active employees from your organisation.'
      using errcode = '22023';
  end if;

  update public.workspace_projects
  set title = trim(p_title),
      description = coalesce(trim(p_description), ''),
      due_date = p_due_date,
      status = p_status,
      manager_profile_id = p_manager_profile_id,
      updated_at = now()
  where id = p_project_id
    and organization_id = v_organization_id;

  if not found then
    raise exception 'The project was not found in your organisation.'
      using errcode = 'P0002';
  end if;

  delete from public.workspace_project_assignments
  where project_id = p_project_id
    and organization_id = v_organization_id;

  insert into public.workspace_project_assignments (
    organization_id, project_id, employee_profile_id, assigned_by
  )
  select v_organization_id, p_project_id, assigned.profile_id, auth.uid()
  from (select distinct unnest(p_assignee_profile_ids) as profile_id) assigned;
end;
$$;

revoke all on function public.create_workspace_project(text, text, date, uuid[], uuid)
  from public, anon, authenticated;
revoke all on function public.update_workspace_project(uuid, text, text, date, text, uuid[], uuid)
  from public, anon, authenticated;
grant execute on function public.create_workspace_project(text, text, date, uuid[], uuid)
  to authenticated;
grant execute on function public.update_workspace_project(uuid, text, text, date, text, uuid[], uuid)
  to authenticated;

create or replace function public.can_send_workspace_message(
  p_organization_id uuid,
  p_sender_profile_id uuid,
  p_recipient_profile_id uuid,
  p_reply_to uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_sender_role public.app_role;
  v_recipient_role public.app_role;
  v_sender_organization_id uuid;
  v_recipient_organization_id uuid;
  v_parent_sender_id uuid;
  v_parent_recipient_id uuid;
begin
  if auth.uid() is null or p_sender_profile_id is distinct from auth.uid() then
    return false;
  end if;

  select role, organization_id
  into v_sender_role, v_sender_organization_id
  from public.profiles
  where id = auth.uid()
    and is_active = true;

  select role, organization_id
  into v_recipient_role, v_recipient_organization_id
  from public.profiles
  where id = p_recipient_profile_id
    and is_active = true;

  if v_sender_role is null
    or v_recipient_role is null
    or p_sender_profile_id = p_recipient_profile_id
    or v_sender_organization_id is distinct from p_organization_id
    or v_recipient_organization_id is distinct from p_organization_id
  then
    return false;
  end if;

  if v_sender_role = 'administrator' then
    null;
  elsif v_sender_role = 'employee' then
    if v_recipient_role not in ('manager', 'supervisor') or not exists (
      select 1
      from public.workspace_projects project
      join public.workspace_project_assignments assignment
        on assignment.project_id = project.id
        and assignment.organization_id = project.organization_id
      where project.organization_id = p_organization_id
        and project.manager_profile_id = p_recipient_profile_id
        and assignment.employee_profile_id = auth.uid()
    ) then
      return false;
    end if;
  elsif v_sender_role in ('manager', 'supervisor') then
    if v_recipient_role = 'administrator' then
      null;
    elsif v_recipient_role <> 'employee' or not exists (
      select 1
      from public.workspace_projects project
      join public.workspace_project_assignments assignment
        on assignment.project_id = project.id
        and assignment.organization_id = project.organization_id
      where project.organization_id = p_organization_id
        and project.manager_profile_id = auth.uid()
        and assignment.employee_profile_id = p_recipient_profile_id
    ) then
      return false;
    end if;
  else
    return false;
  end if;

  if p_reply_to is null then
    return true;
  end if;

  select sender_profile_id, recipient_profile_id
  into v_parent_sender_id, v_parent_recipient_id
  from public.workspace_messages
  where id = p_reply_to
    and organization_id = p_organization_id;

  return (
    v_parent_sender_id = auth.uid()
    and v_parent_recipient_id = p_recipient_profile_id
  ) or (
    v_parent_recipient_id = auth.uid()
    and v_parent_sender_id = p_recipient_profile_id
  );
end;
$$;

revoke all on function public.can_send_workspace_message(uuid, uuid, uuid, uuid)
  from public, anon;
grant execute on function public.can_send_workspace_message(uuid, uuid, uuid, uuid)
  to authenticated;

drop policy if exists "workspace_messages_same_org_insert" on public.workspace_messages;
drop policy if exists "workspace_messages_same_org_thread_insert" on public.workspace_messages;
create policy "workspace_messages_same_org_thread_insert"
  on public.workspace_messages
  for insert with check (
    public.can_send_workspace_message(
      organization_id,
      sender_profile_id,
      recipient_profile_id,
      reply_to
    )
  );

create table if not exists public.workspace_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid references public.workspace_projects(id) on delete set null,
  reporter_profile_id uuid not null references public.profiles(id) on delete cascade,
  recipient_profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 150),
  body text not null check (char_length(body) between 1 and 5000),
  status text not null default 'open'
    check (status in ('open', 'in_progress', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workspace_reports_not_self
    check (reporter_profile_id <> recipient_profile_id)
);

create table if not exists public.workspace_report_replies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  report_id uuid not null references public.workspace_reports(id) on delete cascade,
  sender_profile_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

create index if not exists workspace_reports_recipient_created_idx
  on public.workspace_reports(recipient_profile_id, created_at desc);
create index if not exists workspace_reports_reporter_created_idx
  on public.workspace_reports(reporter_profile_id, created_at desc);
create index if not exists workspace_report_replies_report_created_idx
  on public.workspace_report_replies(report_id, created_at);

create or replace function public.can_create_workspace_report(
  p_organization_id uuid,
  p_project_id uuid,
  p_reporter_profile_id uuid,
  p_recipient_profile_id uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_reporter_role public.app_role;
  v_recipient_role public.app_role;
begin
  if auth.uid() is null or p_reporter_profile_id is distinct from auth.uid() then
    return false;
  end if;

  select role into v_reporter_role
  from public.profiles
  where id = auth.uid()
    and organization_id = p_organization_id
    and is_active = true;

  select role into v_recipient_role
  from public.profiles
  where id = p_recipient_profile_id
    and organization_id = p_organization_id
    and is_active = true;

  if v_reporter_role is null
    or v_recipient_role is null
    or p_recipient_profile_id = auth.uid()
  then
    return false;
  end if;

  if v_reporter_role = 'employee' then
    return p_project_id is not null
      and v_recipient_role in ('manager', 'supervisor')
      and exists (
        select 1
        from public.workspace_projects project
        join public.workspace_project_assignments assignment
          on assignment.project_id = project.id
          and assignment.organization_id = project.organization_id
        where project.id = p_project_id
          and project.organization_id = p_organization_id
          and project.manager_profile_id = p_recipient_profile_id
          and assignment.employee_profile_id = auth.uid()
      );
  end if;

  if v_reporter_role in ('manager', 'supervisor') then
    return p_project_id is null and v_recipient_role = 'administrator';
  end if;

  if v_reporter_role = 'administrator' then
    return p_project_id is null;
  end if;

  return false;
end;
$$;

create or replace function public.can_reply_to_workspace_report(p_report_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.workspace_reports report
      where report.id = p_report_id
        and report.organization_id = public.current_org_id()
        and (
          report.reporter_profile_id = auth.uid()
          or report.recipient_profile_id = auth.uid()
          or public.has_role(array['administrator']::public.app_role[])
        )
    );
$$;

revoke all on function public.can_create_workspace_report(uuid, uuid, uuid, uuid)
  from public, anon;
revoke all on function public.can_reply_to_workspace_report(uuid)
  from public, anon;
grant execute on function public.can_create_workspace_report(uuid, uuid, uuid, uuid)
  to authenticated;
grant execute on function public.can_reply_to_workspace_report(uuid)
  to authenticated;

alter table public.workspace_reports enable row level security;
alter table public.workspace_report_replies enable row level security;

revoke all on public.workspace_reports, public.workspace_report_replies
  from public, anon, authenticated;
grant select on public.workspace_reports to authenticated;
grant insert (
  organization_id, project_id, reporter_profile_id, recipient_profile_id, title, body
) on public.workspace_reports to authenticated;
grant update (status, updated_at) on public.workspace_reports to authenticated;
grant select on public.workspace_report_replies to authenticated;
grant insert (organization_id, report_id, sender_profile_id, body)
  on public.workspace_report_replies to authenticated;

drop policy if exists "workspace_reports_participant_select" on public.workspace_reports;
create policy "workspace_reports_participant_select"
  on public.workspace_reports
  for select using (
    organization_id = public.current_org_id()
    and (
      reporter_profile_id = auth.uid()
      or recipient_profile_id = auth.uid()
      or public.has_role(array['administrator']::public.app_role[])
    )
  );

drop policy if exists "workspace_reports_valid_insert" on public.workspace_reports;
create policy "workspace_reports_valid_insert"
  on public.workspace_reports
  for insert with check (
    public.can_create_workspace_report(
      organization_id,
      project_id,
      reporter_profile_id,
      recipient_profile_id
    )
  );

drop policy if exists "workspace_reports_recipient_update" on public.workspace_reports;
create policy "workspace_reports_recipient_update"
  on public.workspace_reports
  for update using (
    organization_id = public.current_org_id()
    and (
      recipient_profile_id = auth.uid()
      or public.has_role(array['administrator']::public.app_role[])
    )
  )
  with check (
    organization_id = public.current_org_id()
    and (
      recipient_profile_id = auth.uid()
      or public.has_role(array['administrator']::public.app_role[])
    )
  );

drop policy if exists "workspace_report_replies_participant_select" on public.workspace_report_replies;
create policy "workspace_report_replies_participant_select"
  on public.workspace_report_replies
  for select using (
    organization_id = public.current_org_id()
    and public.can_reply_to_workspace_report(report_id)
  );

drop policy if exists "workspace_report_replies_participant_insert" on public.workspace_report_replies;
create policy "workspace_report_replies_participant_insert"
  on public.workspace_report_replies
  for insert with check (
    organization_id = public.current_org_id()
    and sender_profile_id = auth.uid()
    and public.can_reply_to_workspace_report(report_id)
  );

create or replace function public.touch_workspace_report_after_reply()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.workspace_reports
  set updated_at = now()
  where id = new.report_id;
  return new;
end;
$$;
revoke all on function public.touch_workspace_report_after_reply()
  from public, anon, authenticated;

drop trigger if exists workspace_report_reply_touch on public.workspace_report_replies;
create trigger workspace_report_reply_touch
  after insert on public.workspace_report_replies
  for each row execute function public.touch_workspace_report_after_reply();

create table if not exists public.workspace_notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  recipient_profile_id uuid not null references public.profiles(id) on delete cascade,
  announcement_id uuid not null references public.workspace_announcements(id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (recipient_profile_id, announcement_id)
);

create index if not exists workspace_notifications_unread_idx
  on public.workspace_notifications(recipient_profile_id, created_at desc)
  where read_at is null;

alter table public.workspace_notifications enable row level security;
revoke all on public.workspace_notifications from public, anon, authenticated;
grant select on public.workspace_notifications to authenticated;
grant update (read_at) on public.workspace_notifications to authenticated;

drop policy if exists "workspace_notifications_owner_select" on public.workspace_notifications;
create policy "workspace_notifications_owner_select"
  on public.workspace_notifications
  for select using (
    organization_id = public.current_org_id()
    and recipient_profile_id = auth.uid()
  );

drop policy if exists "workspace_notifications_owner_update" on public.workspace_notifications;
create policy "workspace_notifications_owner_update"
  on public.workspace_notifications
  for update using (
    organization_id = public.current_org_id()
    and recipient_profile_id = auth.uid()
  )
  with check (
    organization_id = public.current_org_id()
    and recipient_profile_id = auth.uid()
  );

create or replace function public.notify_workspace_announcement()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.workspace_notifications (
    organization_id, recipient_profile_id, announcement_id
  )
  select new.organization_id, profile.id, new.id
  from public.profiles profile
  where profile.organization_id = new.organization_id
    and profile.is_active = true
    and profile.id <> new.created_by
  on conflict (recipient_profile_id, announcement_id) do nothing;
  return new;
end;
$$;
revoke all on function public.notify_workspace_announcement()
  from public, anon, authenticated;

drop trigger if exists workspace_announcement_notify on public.workspace_announcements;
create trigger workspace_announcement_notify
  after insert on public.workspace_announcements
  for each row execute function public.notify_workspace_announcement();

revoke all on public.workspace_announcements from anon, authenticated;
grant select, insert, delete on public.workspace_announcements to authenticated;
grant update (title, body, updated_at) on public.workspace_announcements to authenticated;

drop policy if exists "workspace_announcements_management_update" on public.workspace_announcements;
create policy "workspace_announcements_management_update"
  on public.workspace_announcements
  for update using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager']::public.app_role[])
  )
  with check (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager']::public.app_role[])
  );

drop policy if exists "workspace_announcements_management_delete" on public.workspace_announcements;
create policy "workspace_announcements_management_delete"
  on public.workspace_announcements
  for delete using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager']::public.app_role[])
  );

alter table public.departments enable row level security;
alter table public.teams enable row level security;
revoke all on public.departments, public.teams from anon, authenticated;
grant select, insert, update, delete on public.departments, public.teams to authenticated;

drop policy if exists "departments_admin_manager_insert" on public.departments;
drop policy if exists "departments_admin_manager_update" on public.departments;
drop policy if exists "departments_admin_insert" on public.departments;
drop policy if exists "departments_admin_update" on public.departments;
drop policy if exists "departments_admin_delete" on public.departments;
create policy "departments_admin_insert"
  on public.departments
  for insert with check (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator']::public.app_role[])
  );
create policy "departments_admin_update"
  on public.departments
  for update using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator']::public.app_role[])
  )
  with check (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator']::public.app_role[])
  );
create policy "departments_admin_delete"
  on public.departments
  for delete using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator']::public.app_role[])
  );

drop policy if exists "teams_admin_manager_insert" on public.teams;
drop policy if exists "teams_admin_manager_update" on public.teams;
drop policy if exists "teams_admin_insert" on public.teams;
drop policy if exists "teams_admin_update" on public.teams;
drop policy if exists "teams_admin_delete" on public.teams;
create policy "teams_admin_insert"
  on public.teams
  for insert with check (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator']::public.app_role[])
  );
create policy "teams_admin_update"
  on public.teams
  for update using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator']::public.app_role[])
  )
  with check (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator']::public.app_role[])
  );
create policy "teams_admin_delete"
  on public.teams
  for delete using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator']::public.app_role[])
  );

drop policy if exists "employees_admin_manager_update" on public.employees;
drop policy if exists "employees_admin_update" on public.employees;
create policy "employees_admin_update"
  on public.employees
  for update using (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator']::public.app_role[])
  )
  with check (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator']::public.app_role[])
  );
revoke update on public.employees from authenticated;
grant update (department_id, team_id, supervisor_profile_id)
  on public.employees to authenticated;

create table if not exists public.workspace_presence (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  last_seen_at timestamptz not null default now()
);

create index if not exists workspace_presence_org_seen_idx
  on public.workspace_presence(organization_id, last_seen_at desc);

alter table public.workspace_presence enable row level security;
revoke all on public.workspace_presence from public, anon, authenticated;
grant select on public.workspace_presence to authenticated;

drop policy if exists "workspace_presence_management_select" on public.workspace_presence;
create policy "workspace_presence_management_select"
  on public.workspace_presence
  for select using (
    organization_id = public.current_org_id()
    and (
      profile_id = auth.uid()
      or public.has_role(array['administrator', 'manager', 'supervisor']::public.app_role[])
    )
  );

create or replace function public.touch_workspace_presence()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_organization_id uuid := public.current_org_id();
begin
  if auth.uid() is null or v_organization_id is null then
    raise exception 'An active workspace account is required.'
      using errcode = '42501';
  end if;

  insert into public.workspace_presence (profile_id, organization_id, last_seen_at)
  values (auth.uid(), v_organization_id, now())
  on conflict (profile_id) do update
  set organization_id = excluded.organization_id,
      last_seen_at = now();
end;
$$;

revoke all on function public.touch_workspace_presence() from public, anon, authenticated;
grant execute on function public.touch_workspace_presence() to authenticated;

do $$
declare
  v_table text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach v_table in array array[
      'workspace_reports',
      'workspace_report_replies',
      'workspace_notifications',
      'workspace_presence'
    ]
    loop
      if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = v_table
      ) then
        execute format('alter publication supabase_realtime add table public.%I', v_table);
      end if;
    end loop;
  else
    raise notice 'supabase_realtime publication is unavailable; refresh fallback remains enabled.';
  end if;
end;
$$;
