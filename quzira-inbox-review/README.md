# Quozira Inbox Review Package

This folder contains only the source files responsible for the workspace chat inbox. It does not contain environment files, credentials, database dumps, or customer records.

## How the inbox works

The logged-in workspace route is `app/(workspace)/chat-inbox/page.tsx`. It verifies the current workspace session and profile, then renders `app/(workspace)/chat-inbox/chat-inbox.tsx`.

Authentication starts in `lib/auth.ts`. That file:

1. Gets the current Supabase Auth user.
2. Redirects unauthenticated users to `/login`.
3. Loads the user's active workspace profile.
4. Redirects incomplete or inactive accounts to provisioning pages.

The browser-side Supabase client is `lib/supabase/client.ts`. It creates a normal logged-in Supabase session using the project's publishable browser configuration. The inbox does not create or use a Supabase service-role client.

The server-side Supabase client is `lib/supabase/server.ts`. It is used by authenticated workspace pages and authentication helpers to read the current session and profile.

## Reading conversations

`chat-inbox.tsx` first queries `chat_agents` with the logged-in user's ID. If no active row is found, it shows a not-set-up message and does not load chat data.

For active agents, it reads these tables through Supabase:

- `chat_conversations` for customer details, status, assignment, source page, and activity time.
- `chat_messages` for message history, sender type, and sender agent ID.
- `chat_handover_requests` to identify conversations that need a person.
- `chat_agents` to resolve agent display names.

The open conversation is paginated in batches of 1,000 messages. Conversation previews and the selected conversation history are refreshed every 10 seconds. Supabase Realtime also listens for changes in:

- `chat_conversations`
- `chat_messages`
- `chat_handover_requests`

The UI has four filters:

- **Needs a person**: waiting-for-human status or a pending handover request.
- **Mine**: human-handling conversations assigned to the logged-in agent.
- **AI**: conversations handled by AI.
- **Closed**: closed conversations.

## Sending replies and changing status

The inbox sends direct normal-user Supabase writes. Row Level Security must permit the active agent to make these changes.

A reply:

1. Trims the entered text and rejects an empty message.
2. Inserts a row into `chat_messages` with `sender_type = "agent"` and `sender_agent_id` set to the logged-in agent ID.
3. Updates `chat_conversations.last_message_at`.
4. If needed, changes `waiting_human` or another unowned conversation to `human_handling` and assigns it to the agent.
5. Marks pending handover requests as accepted when takeover is required.

Enter sends a reply. Shift+Enter adds a new line.

Takeover updates the conversation to `human_handling`, assigns the agent, accepts pending handover requests, inserts a localized introduction in `chat_messages`, and updates activity time.

Hand back to AI clears `assigned_agent_id` and sets status to `ai_handling`. Close sets status to `closed` and marks pending handover requests as resolved.

Message text is rendered as React text, not HTML.

## Presence

When switched online, the inbox calls the `chat_agent_heartbeat()` RPC immediately and every 30 seconds while open. Switching offline or leaving the page calls `chat_agent_go_offline()`.

## Navigation and legacy routes

`app/(workspace)/layout.tsx` adds the Inbox navigation item and calculates its waiting-conversation badge for active chat agents.

`app/(workspace)/chat-inbox/[conversationId]/page.tsx` accepts an older conversation URL and redirects it to `/chat-inbox?conversation=<uuid>`.
