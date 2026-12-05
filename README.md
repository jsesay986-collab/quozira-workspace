# QUOZIRA WORKSPACE

Secure internal business and customer-service workspace built with Next.js and Supabase.

## Current foundation

The current implementation provides:

- Supabase email/password authentication
- Protected App Router routes
- Password recovery and confirmation callbacks
- Role-aware workspace navigation
- Database-backed active-employee dashboard count
- Employee directory and administrator-only user invitations
- Administrator-controlled account activation with email-confirmation and last-sign-in status
- Employee-facing dashboard, private schedule view, and workspace chat inbox
- Organisation, profile, employee, and invitation foundations
- Row Level Security policies
- Phase 1 Supabase migration
- Working routes for all sidebar links, with clear empty states where a module is not yet configured

## Development

```powershell
npm install
copy .env.example .env.local
npm run dev
```

Apply `supabase/migrations/202612030001_phase1_foundation.sql` in Supabase before testing the application.
Apply `supabase/migrations/202612040001_employee_onboarding_schedule.sql` for schedule assignments and employee-only data access policies.

Employee invitations require `SUPABASE_SERVICE_ROLE_KEY` to be set only as a server environment variable (for example, in Vercel Project Settings → Environment Variables). Never prefix it with `NEXT_PUBLIC_` or commit its value. Public employee registration remains disabled; administrators invite users from **Settings → User Management**.

## Website chat inbox

The inbox reads chat rows using the signed-in browser Supabase client (`NEXT_PUBLIC_SUPABASE_URL`) and server actions. `lib/supabase/chat-admin.ts` resolves its server-side chat URL in this order: `CHAT_SUPABASE_URL`, `SUPABASE_URL`, then `NEXT_PUBLIC_SUPABASE_URL`. Its service-role key order is `CHAT_SUPABASE_SERVICE_ROLE_KEY`, then `SUPABASE_SERVICE_ROLE_KEY`. Keep service-role keys server-only. For the current direct browser reads and Realtime subscriptions to work, the browser URL and server chat URL must identify the same Supabase project.

The Workspace Auth user's ID is the agent ID throughout chat: `chat_agents.user_id`, `agent_presence.user_id`, `chat_conversations.assigned_agent_id`, `chat_messages.sender_agent_id`, and `chat_handover_requests.handled_by`. The fresh-schema migration intentionally does not make `chat_agents.user_id` a foreign key to the chat project's `auth.users`; an agent's Workspace identity is stored as a UUID. The inbox only enables Online for a matching active `chat_agents` row. Presence is considered current for two minutes.

For a **fresh** chat schema, apply the chat setup files in this order in the Supabase project that will hold the website chat tables:

1. Apply `supabase/migrations/20261205160621_202612050002_website_chat_tables.sql.sql`.
2. Apply `supabase/migrations/20261205160731_202612050003_chat_routing_and_leads.sql.sql`.
3. Apply `supabase/chat_agent_presence_setup.sql`.
4. Apply `supabase/chat_handoff_setup.sql`.

The chat migrations turn RLS on and explicitly grant the server-only `service_role` access needed by Workspace server actions and website server routes. Workspace server actions check the signed-in Workspace administrator before changing the agent roster. The database functions expose only online availability publicly; the handoff queue function can be executed only by `service_role`.

For an **existing** chat database, do not rerun the fresh-schema migrations over live tables. Review the additive SQL in `supabase/chat_agent_presence_setup.sql` and `supabase/chat_handoff_setup.sql` and apply it manually in Supabase SQL Editor. Neither script deletes data. The older `supabase/chat_inbox_setup.sql` is an alternative legacy setup; do not combine it with the newer migration sequence.

The website's server must call the Workspace `POST /api/chat/handoff` endpoint with `Authorization: Bearer <WEBSITE_SHARED_SECRET>`, `Content-Type: application/json`, and JSON fields `conversationId` (UUID) and `reason` (1–180 characters). The endpoint creates at most one pending handover per conversation at a time, changes its status to `waiting_human`, and returns `{ "ok": true, "status": "waiting_human" }`. The website should bound this server-to-server request to about eight seconds and show its own friendly fallback if it times out; that timeout belongs in the website project.

Set `WEBSITE_SHARED_SECRET` in both Vercel projects, and set `WORKSPACE_CHAT_HANDOFF_URL` in the website project to the deployed Workspace URL ending in `/api/chat/handoff`. Add `CHAT_SUPABASE_URL` and `CHAT_SUPABASE_SERVICE_ROLE_KEY` to the Workspace Vercel project. Values go in Vercel's Environment Variables only—never in source files or browser code. Redeploy the Workspace after changing its variables.
