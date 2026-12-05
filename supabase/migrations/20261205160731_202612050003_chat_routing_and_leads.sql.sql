/*
# Website chat: availability check, lead capture, roster management

1. Short description
Adds the pieces the website widget needs to route customers to online agents:
a public "is any chat agent online?" check and the ability for a visitor to
leave follow-up details (a lead) when the team is away. Workspace server
actions manage the agent roster after checking the administrator's Workspace role.

2. Modified Tables
- `chat_agents`: authenticated users can read the active roster; server-side
  Workspace actions manage the roster with the service role after checking the
  administrator's Workspace role.
- `chat_leads`: granted insert to `anon` so the website widget can save a
  lead; the policy requires the lead to point at a conversation created by the
  same visitor token.

3. New Functions
- `is_chat_agent_online()` (security definer, returns boolean): true when at
  least one chat agent checked in online during the last two minutes. Callable
  by anonymous website visitors; it reveals nothing about individual agents.
  Execute is revoked from `public` and granted to `anon` and `authenticated`.

4. Security notes
- The availability function uses SECURITY DEFINER with a fixed search_path and
  reads only aggregate presence information.
- Visitor lead inserts remain limited by the foreign key to an existing
  conversation owned by the visitor's token.
*/

-- The Workspace checks administrator access before using its server role.
grant select on public.chat_agents to authenticated;

-- Visitor lead capture -------------------------------------------------------
grant insert (conversation_id, name, email) on public.chat_leads to anon;

drop policy if exists "Visitors can create leads" on public.chat_leads;
create policy "Visitors can create leads"
on public.chat_leads for insert
to anon
with check (
  exists (
    select 1 from public.chat_conversations c
    where c.id = conversation_id
      and c.visitor_token::text
        = coalesce(current_setting('request.headers', true)::json->>'x-visitor-token', '')
  )
);

-- Public availability check --------------------------------------------------
create or replace function public.is_chat_agent_online()
returns boolean
language sql
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.agent_presence as presence
    join public.chat_agents as agent on agent.user_id = presence.user_id
    where agent.is_active = true
      and presence.is_online = true
      and presence.last_seen >= now() - interval '2 minutes'
      and presence.last_seen <= now() + interval '30 seconds'
  );
$$;

revoke execute on function public.is_chat_agent_online() from public, anon, authenticated;
grant execute on function public.is_chat_agent_online() to anon, authenticated;
grant execute on function public.is_chat_agent_online() to service_role;
