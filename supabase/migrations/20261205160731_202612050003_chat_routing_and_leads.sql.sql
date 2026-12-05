/*
# Website chat: availability check, lead capture, roster management

1. Short description
Adds the pieces the website widget needs to route customers to online agents:
a public "is any chat agent online?" check, the ability for a visitor to leave
follow-up details (a lead) when the team is away, and the database privileges
an administrator needs to switch chat agents on and off from User Management.

2. Modified Tables
- `chat_agents`: granted insert/update/delete to `authenticated` so an
  administrator can activate and deactivate chat agents (the row level
  security policy added earlier limits this to administrators).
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

-- Roster management privileges (policy restricts to administrators) --------
grant select, insert, update, delete on public.chat_agents to authenticated;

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
set search_path = public
as $$
  select exists (
    select 1
    from public.agent_presence
    where is_online = true
      and last_seen > now() - interval '120 seconds'
  );
$$;

revoke execute on function public.is_chat_agent_online() from public, anon, authenticated;
grant execute on function public.is_chat_agent_online() to anon, authenticated;
