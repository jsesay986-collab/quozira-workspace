alter table public.profiles
  add column if not exists workspace_role text;

alter table public.profiles
  add column if not exists is_supervisor boolean not null default false;

update public.profiles
set workspace_role = case role::text
  when 'administrator' then 'admin'
  when 'manager' then 'manager'
  when 'supervisor' then 'manager'
  when 'employee' then 'agent'
end
where workspace_role is null;

update public.profiles
set is_supervisor = true
where role::text = 'supervisor'
  and is_supervisor = false;

alter table public.profiles
  alter column workspace_role set not null;

alter table public.profiles
  alter column is_supervisor set not null;

alter table public.invitations
  add column if not exists workspace_role text;

alter table public.invitations
  add column if not exists is_supervisor boolean not null default false;

update public.invitations
set workspace_role = case role::text
  when 'administrator' then 'admin'
  when 'manager' then 'manager'
  when 'supervisor' then 'manager'
  when 'employee' then 'agent'
end
where workspace_role is null;

update public.invitations
set is_supervisor = true
where role::text = 'supervisor'
  and is_supervisor = false;

alter table public.invitations
  alter column workspace_role set not null;

grant select (workspace_role, is_supervisor) on public.profiles to authenticated;
grant select (workspace_role, is_supervisor) on public.invitations to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_workspace_role_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_workspace_role_check
      check (workspace_role in ('owner', 'admin', 'manager', 'agent', 'client'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_client_has_no_workspace_org_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_client_has_no_workspace_org_check
      check (workspace_role <> 'client' or organization_id is null);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'invitations_workspace_role_check'
      and conrelid = 'public.invitations'::regclass
  ) then
    alter table public.invitations
      add constraint invitations_workspace_role_check
      check (workspace_role in ('owner', 'admin', 'manager', 'agent', 'client'));
  end if;
end
$$;

create unique index if not exists profiles_single_workspace_owner_idx
  on public.profiles (workspace_role)
  where workspace_role = 'owner';

create or replace function public.sync_workspace_role_compatibility()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_workspace_role text;
begin
  if tg_op = 'INSERT' then
    if new.workspace_role is null then
      v_workspace_role := case new.role::text
        when 'administrator' then 'admin'
        when 'manager' then 'manager'
        when 'supervisor' then 'manager'
        when 'employee' then 'agent'
      end;
      if new.role::text = 'supervisor' then
        new.is_supervisor := true;
      end if;
    else
      v_workspace_role := new.workspace_role;
    end if;
  elsif new.role::text is distinct from old.role::text then
    if old.workspace_role in ('owner', 'client') then
      new.workspace_role := old.workspace_role;
      return new;
    end if;

    if new.role::text = 'supervisor' then
      new.is_supervisor := true;
    elsif old.role::text = 'supervisor' then
      new.is_supervisor := false;
    end if;
    v_workspace_role := case new.role::text
      when 'administrator' then 'admin'
      when 'manager' then 'manager'
      when 'supervisor' then 'manager'
      when 'employee' then 'agent'
    end;
  elsif new.workspace_role is distinct from old.workspace_role then
    v_workspace_role := new.workspace_role;
  else
    return new;
  end if;

  new.workspace_role := v_workspace_role;

  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'profiles_sync_workspace_role'
      and tgrelid = 'public.profiles'::regclass
      and not tgisinternal
  ) then
    create trigger profiles_sync_workspace_role
      before insert or update on public.profiles
      for each row execute function public.sync_workspace_role_compatibility();
  end if;

  if not exists (
    select 1 from pg_trigger
    where tgname = 'invitations_sync_workspace_role'
      and tgrelid = 'public.invitations'::regclass
      and not tgisinternal
  ) then
    create trigger invitations_sync_workspace_role
      before insert or update on public.invitations
      for each row execute function public.sync_workspace_role_compatibility();
  end if;
end
$$;
