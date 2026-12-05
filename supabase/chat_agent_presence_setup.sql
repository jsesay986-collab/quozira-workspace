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

alter table public.chat_agents enable row level security;
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_handover_requests enable row level security;

grant all on table
  public.chat_agents,
  public.agent_presence,
  public.chat_conversations,
  public.chat_messages,
  public.chat_handover_requests
to service_role;

create or replace function public.is_chat_agent_online()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.chat_agents as agent
    join public.agent_presence as presence on presence.user_id = agent.user_id
    where agent.is_active = true
      and presence.is_online = true
      and presence.last_seen >= now() - interval '2 minutes'
      and presence.last_seen <= now() + interval '30 seconds'
  );
$$;

revoke all on function public.is_chat_agent_online() from public, anon, authenticated;
grant execute on function public.is_chat_agent_online() to anon, authenticated;
grant execute on function public.is_chat_agent_online() to service_role;
