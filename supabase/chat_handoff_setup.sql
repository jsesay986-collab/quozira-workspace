alter table public.chat_handover_requests
  add column if not exists reason text not null default '';

alter table public.chat_agents enable row level security;
alter table public.agent_presence enable row level security;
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
as $function$
  select exists (
    select 1
    from public.chat_agents as agent
    join public.agent_presence as presence on presence.user_id = agent.user_id
    where agent.is_active = true
      and presence.is_online = true
      and presence.last_seen >= now() - interval '2 minutes'
      and presence.last_seen <= now() + interval '30 seconds'
  );
$function$;

revoke all on function public.is_chat_agent_online()
  from public, anon, authenticated;
grant execute on function public.is_chat_agent_online()
  to anon, authenticated, service_role;

create or replace function public.queue_chat_handover(
  p_conversation_id uuid,
  p_reason text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  if p_reason is null or char_length(btrim(p_reason)) not between 1 and 180 then
    raise exception 'Invalid handoff reason.' using errcode = '22023';
  end if;

  perform 1
  from public.chat_conversations as conversation
  where conversation.id = p_conversation_id
  for update;

  if not found then
    return false;
  end if;

  if not exists (
    select 1
    from public.chat_handover_requests as handover
    where handover.conversation_id = p_conversation_id
      and handover.status = 'pending'
  ) then
    insert into public.chat_handover_requests (
      conversation_id,
      reason,
      status,
      requested_at
    )
    values (
      p_conversation_id,
      btrim(p_reason),
      'pending',
      now()
    );
  end if;

  update public.chat_conversations
  set status = 'waiting_human',
      last_message_at = now()
  where id = p_conversation_id;

  return true;
end;
$function$;

revoke all on function public.queue_chat_handover(uuid, text)
  from public, anon, authenticated;
grant execute on function public.queue_chat_handover(uuid, text)
  to service_role;
