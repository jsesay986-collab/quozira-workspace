create extension if not exists pgcrypto;

create table if not exists public.agent_presence (
  user_id uuid primary key,
  is_online boolean not null default false,
  last_seen timestamptz not null default now()
);

create index if not exists agent_presence_online_seen_idx
  on public.agent_presence(is_online, last_seen desc);

alter table public.agent_presence enable row level security;
revoke all on public.agent_presence from public, anon, authenticated;
grant all on public.agent_presence to service_role;

create table if not exists public.chat_leads (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id),
  name text not null check (char_length(trim(name)) between 1 and 160),
  email text not null check (char_length(trim(email)) between 3 and 254),
  status text not null default 'new',
  assigned_to uuid,
  notes text not null default '',
  created_at timestamptz not null default now()
);

alter table public.chat_leads
  add column if not exists status text not null default 'new';
alter table public.chat_leads
  add column if not exists assigned_to uuid;
alter table public.chat_leads
  add column if not exists notes text not null default '';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'chat_leads_status_check'
      and conrelid = 'public.chat_leads'::regclass
  ) then
    alter table public.chat_leads
      add constraint chat_leads_status_check
      check (status in ('new', 'contacted', 'qualified', 'won', 'lost'))
      not valid;
  end if;
end
$$;

create index if not exists chat_leads_created_at_idx
  on public.chat_leads(created_at desc);

alter table public.chat_leads enable row level security;
revoke all on public.chat_leads from public, anon, authenticated;
grant all on public.chat_leads to service_role;
