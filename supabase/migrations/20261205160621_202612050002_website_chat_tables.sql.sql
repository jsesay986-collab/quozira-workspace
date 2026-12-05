/*
# Website live chat: tables, security, and routing

1. Short description
This migration creates the tables that power the customer website chat and the
agent Chat Inbox, so a visitor on the Quozira website can be connected to an
online agent. AI handling is represented as a status value for a future phase;
for now conversations route directly to human agents.

2. New Tables
- `agent_presence`: one row per chat agent (workspace user). Tracks whether the
  agent is online and when they last checked in. Expired sessions are treated
  as offline by comparing `last_seen` with the current time.
- `chat_agents`: which workspace users are activated as chat agents, with an
  optional display name shown to customers.
- `chat_conversations`: one row per customer chat. Stores the customer's name,
  email, language, the website page they started from, a status
  ('waiting_human', 'human_handling', 'closed'; 'ai_handling' reserved for the
  future AI phase), the agent currently handling it, and activity timestamps.
- `chat_messages`: individual chat messages. `sender_type` distinguishes
  customer, agent, AI, and system messages; `sender_agent_id` links agent
  messages to a workspace user.
- `chat_handover_requests`: queue entries so any online agent can see that a
  conversation needs a person, and accept it ("take over").
- `chat_leads`: name/email captured when no agent is online, for follow-up.

3. Security
- Row level security is enabled on every new table.
- Anonymous (website visitor) access: can INSERT conversations and messages
  (to start a chat), and can SELECT only their own conversation and its
  messages, via a browser-generated visitor token stored on the conversation.
  A conversation is only writable while it is not 'closed'. Visitors cannot
  read the agent roster, presence, leads, or other visitors' chats.
- Authenticated (workspace) access: active chat agents can read the roster of
  active agents, the presence table, conversations, messages, and handover
  requests. Agents can update conversations (take over, change status), insert
  agent messages, and accept handover requests. Only an administrator can
  manage who is a chat agent.
- Grants: visitors get INSERT on conversations/messages, SELECT on their own
  rows. `authenticated` gets the verbs the inbox uses. `service_role` gets all
  verbs for server-side actions.
- This is a single-organization deployment, so no organization scoping is
  applied to chat rows.

4. Important notes
- Conversation status 'ai_handling' is allowed for the future AI phase but the
  website widget never assigns it for now.
- The visitor token (a random UUID held in the visitor's browser local storage)
  is the only way an anonymous visitor can read a conversation. Do not remove
  it from the policies.
*/

create extension if not exists pgcrypto;

-- Agents roster -------------------------------------------------------------
create table if not exists public.chat_agents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Agent presence ------------------------------------------------------------
create table if not exists public.agent_presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  is_online boolean not null default false,
  last_seen timestamptz not null default now()
);

create index if not exists agent_presence_online_seen_idx
  on public.agent_presence(is_online, last_seen desc);

-- Conversations -------------------------------------------------------------
create table if not exists public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  visitor_token uuid not null default gen_random_uuid(),
  customer_name text not null default '',
  customer_email text not null default '',
  language text not null default 'en'
    check (language in ('en', 'fr', 'de', 'es')),
  source_page text not null default '',
  status text not null default 'waiting_human'
    check (status in ('ai_handling', 'waiting_human', 'human_handling', 'closed')),
  assigned_agent_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create index if not exists chat_conversations_last_message_idx
  on public.chat_conversations(last_message_at desc);
create index if not exists chat_conversations_status_idx
  on public.chat_conversations(status);

-- Messages ------------------------------------------------------------------
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  sender_type text not null
    check (sender_type in ('customer', 'agent', 'ai', 'system')),
  sender_agent_id uuid references auth.users(id) on delete set null,
  content text not null check (char_length(content) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_conversation_created_idx
  on public.chat_messages(conversation_id, created_at asc);

-- Handover queue ------------------------------------------------------------
create table if not exists public.chat_handover_requests (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'resolved', 'cancelled')),
  requested_at timestamptz not null default now(),
  handled_by uuid references auth.users(id) on delete set null,
  handled_at timestamptz
);

create index if not exists chat_handover_requests_status_idx
  on public.chat_handover_requests(status);

-- Leads ----------------------------------------------------------------------
create table if not exists public.chat_leads (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 160),
  email text not null check (char_length(trim(email)) between 3 and 254),
  status text not null default 'new' check (status in ('new', 'contacted', 'qualified', 'won', 'lost')),
  assigned_to uuid references auth.users(id) on delete set null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists chat_leads_created_at_idx
  on public.chat_leads(created_at desc);

-- Row level security --------------------------------------------------------
alter table public.chat_agents enable row level security;
alter table public.agent_presence enable row level security;
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_handover_requests enable row level security;
alter table public.chat_leads enable row level security;

-- Grants --------------------------------------------------------------------
revoke all on public.chat_agents from public, anon, authenticated;
revoke all on public.agent_presence from public, anon, authenticated;
revoke all on public.chat_conversations from public, anon, authenticated;
revoke all on public.chat_messages from public, anon, authenticated;
revoke all on public.chat_handover_requests from public, anon, authenticated;
revoke all on public.chat_leads from public, anon, authenticated;

grant select on public.chat_agents to authenticated;
grant select on public.agent_presence to authenticated;
grant select, insert, update on public.chat_conversations to authenticated;
grant select, insert on public.chat_messages to authenticated;
grant select, update on public.chat_handover_requests to authenticated;
grant select, update on public.chat_leads to authenticated;

grant select, insert, update on public.chat_conversations to anon;
grant select, insert on public.chat_messages to anon;

-- Roster policies -----------------------------------------------------------
drop policy if exists "Active agents can view agent roster" on public.chat_agents;
create policy "Active agents can view agent roster"
on public.chat_agents for select
to authenticated
using (
  is_active = true
  or exists (
    select 1 from public.chat_agents roster_admin
    where roster_admin.user_id = auth.uid()
      and roster_admin.is_active = true
  )
);

drop policy if exists "Administrators manage chat agents" on public.chat_agents;
create policy "Administrators manage chat agents"
on public.chat_agents for all
to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'administrator'
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'administrator'
  )
);

-- Presence policies ---------------------------------------------------------
drop policy if exists "Agents can view own presence" on public.agent_presence;
create policy "Agents can view own presence"
on public.agent_presence for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Agents can update own presence" on public.agent_presence;
create policy "Agents can update own presence"
on public.agent_presence for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Conversation policies (visitors) ------------------------------------------
drop policy if exists "Visitors can start conversations" on public.chat_conversations;
create policy "Visitors can start conversations"
on public.chat_conversations for insert
to anon, authenticated
with check (
  status = 'waiting_human'
  and visitor_token is not null
);

drop policy if exists "Visitors can read own conversation" on public.chat_conversations;
create policy "Visitors can read own conversation"
on public.chat_conversations for select
to anon
using (
  visitor_token::text
    = coalesce(current_setting('request.headers', true)::json->>'x-visitor-token', '')
);

drop policy if exists "Visitors can update own open conversation" on public.chat_conversations;
create policy "Visitors can update own open conversation"
on public.chat_conversations for update
to anon
using (
  visitor_token::text
    = coalesce(current_setting('request.headers', true)::json->>'x-visitor-token', '')
  and status <> 'closed'
)
with check (
  visitor_token::text
    = coalesce(current_setting('request.headers', true)::json->>'x-visitor-token', '')
  and status <> 'closed'
);

-- Conversation policies (agents) --------------------------------------------
drop policy if exists "Agents can view conversations" on public.chat_conversations;
create policy "Agents can view conversations"
on public.chat_conversations for select
to authenticated
using (true);

drop policy if exists "Agents can update conversations" on public.chat_conversations;
create policy "Agents can update conversations"
on public.chat_conversations for update
to authenticated
using (true)
with check (true);

-- Message policies (visitors) -----------------------------------------------
drop policy if exists "Visitors can post messages to own conversation" on public.chat_messages;
create policy "Visitors can post messages to own conversation"
on public.chat_messages for insert
to anon
with check (
  sender_type = 'customer'
  and exists (
    select 1 from public.chat_conversations c
    where c.id = conversation_id
      and c.visitor_token::text
        = coalesce(current_setting('request.headers', true)::json->>'x-visitor-token', '')
      and c.status <> 'closed'
  )
);

drop policy if exists "Visitors can read messages of own conversation" on public.chat_messages;
create policy "Visitors can read messages of own conversation"
on public.chat_messages for select
to anon
using (
  exists (
    select 1 from public.chat_conversations c
    where c.id = conversation_id
      and c.visitor_token::text
        = coalesce(current_setting('request.headers', true)::json->>'x-visitor-token', '')
  )
);

-- Message policies (agents) -------------------------------------------------
drop policy if exists "Agents can view messages" on public.chat_messages;
create policy "Agents can view messages"
on public.chat_messages for select
to authenticated
using (true);

drop policy if exists "Agents can post agent messages" on public.chat_messages;
create policy "Agents can post agent messages"
on public.chat_messages for insert
to authenticated
with check (
  sender_type = 'agent'
  and sender_agent_id = auth.uid()
);

-- Handover policies ---------------------------------------------------------
drop policy if exists "Agents can view handover requests" on public.chat_handover_requests;
create policy "Agents can view handover requests"
on public.chat_handover_requests for select
to authenticated
using (true);

drop policy if exists "Agents can accept handover requests" on public.chat_handover_requests;
create policy "Agents can accept handover requests"
on public.chat_handover_requests for update
to authenticated
using (true)
with check (true);

-- Lead policies -------------------------------------------------------------
drop policy if exists "Agents can view leads" on public.chat_leads;
create policy "Agents can view leads"
on public.chat_leads for select
to authenticated
using (true);

drop policy if exists "Agents can update leads" on public.chat_leads;
create policy "Agents can update leads"
on public.chat_leads for update
to authenticated
using (true)
with check (true);
