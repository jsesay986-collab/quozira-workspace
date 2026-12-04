alter table public.workspace_messages
  add column if not exists reply_to uuid
  references public.workspace_messages(id) on delete set null;

create index if not exists workspace_messages_reply_to_idx
  on public.workspace_messages(reply_to);

create or replace function public.update_workspace_project(
  p_project_id uuid,
  p_title text,
  p_description text,
  p_due_date date,
  p_status text,
  p_assignee_profile_ids uuid[]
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

  if p_assignee_profile_ids is null
    or cardinality(p_assignee_profile_ids) > 500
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
    raise exception 'Choose active employees from your organisation.'
      using errcode = '22023';
  end if;

  update public.workspace_projects
  set title = trim(p_title),
      description = coalesce(trim(p_description), ''),
      due_date = p_due_date,
      status = p_status,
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

create or replace function public.delete_workspace_project(p_project_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null
    or not public.has_role(array['administrator', 'manager']::public.app_role[])
  then
    raise exception 'Only an active administrator or manager can remove projects.'
      using errcode = '42501';
  end if;

  delete from public.workspace_projects
  where id = p_project_id
    and organization_id = public.current_org_id();

  if not found then
    raise exception 'The project was not found in your organisation.'
      using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.update_workspace_project(uuid, text, text, date, text, uuid[])
  from public, anon, authenticated;
revoke all on function public.delete_workspace_project(uuid)
  from public, anon, authenticated;
grant execute on function public.update_workspace_project(uuid, text, text, date, text, uuid[])
  to authenticated;
grant execute on function public.delete_workspace_project(uuid)
  to authenticated;

drop policy if exists "workspace_messages_same_org_insert" on public.workspace_messages;
create policy "workspace_messages_same_org_thread_insert"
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
    and (
      reply_to is null
      or exists (
        select 1
        from public.workspace_messages parent
        where parent.id = reply_to
          and parent.organization_id = public.current_org_id()
          and (
            (parent.sender_profile_id = auth.uid()
              and parent.recipient_profile_id = recipient_profile_id)
            or (parent.recipient_profile_id = auth.uid()
              and parent.sender_profile_id = recipient_profile_id)
          )
      )
    )
  );

drop policy if exists "employee_schedules_management_insert" on public.employee_schedules;
create policy "employee_schedules_management_insert"
  on public.employee_schedules
  for insert with check (
    organization_id = public.current_org_id()
    and public.has_role(array['administrator', 'manager']::public.app_role[])
    and exists (
      select 1
      from public.profiles p
      join public.employees e
        on e.profile_id = p.id
        and e.organization_id = p.organization_id
        and e.employment_status = 'active'
      where p.id = employee_profile_id
        and p.organization_id = public.current_org_id()
        and p.role = 'employee'
        and p.is_active = true
    )
  );

drop policy if exists "employee_schedules_management_update" on public.employee_schedules;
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
      join public.employees e
        on e.profile_id = p.id
        and e.organization_id = p.organization_id
        and e.employment_status = 'active'
      where p.id = employee_profile_id
        and p.organization_id = public.current_org_id()
        and p.role = 'employee'
        and p.is_active = true
    )
  );

revoke all on public.employee_schedules from anon, authenticated;
grant select, insert, update, delete on public.employee_schedules to authenticated;

alter table public.workspace_projects replica identity full;
alter table public.workspace_project_assignments replica identity full;
alter table public.workspace_messages replica identity full;
alter table public.workspace_announcements replica identity full;
alter table public.employee_schedules replica identity full;

do $$
declare
  v_table text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach v_table in array array[
      'workspace_projects',
      'workspace_project_assignments',
      'workspace_messages',
      'workspace_announcements',
      'employee_schedules'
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
    raise notice 'supabase_realtime publication is unavailable; app refresh fallback remains enabled.';
  end if;
end;
$$;
