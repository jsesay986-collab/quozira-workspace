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

The chat inbox connects to the website's Supabase project separately from the workspace database. Add `CHAT_SUPABASE_URL` and `CHAT_SUPABASE_SERVICE_ROLE_KEY` to the workspace's Vercel environment variables. Keep the service role key server-only; it is used only by `lib/supabase/chat-admin.ts`. Apply `supabase/chat_inbox_setup.sql` in the website project's Supabase SQL Editor to add the `agent_presence` and `chat_leads` tables. Redeploy the workspace after adding the variables.

Signed-in workspace members can open **Chat inbox** to read conversations, take over, reply, return a conversation to Ben, or close it. The inbox and leads list poll for updates every three seconds. Agents can switch their presence online or offline; online presence check-ins continue while any authenticated workspace page is open.

If the chat database does not yet have `public.agent_presence`, run `supabase/chat_agent_presence_setup.sql` in the same Supabase project that contains the website chat tables. This adds only the presence table and the boolean `is_chat_agent_online()` RPC used by the built-in test widget. The website availability endpoint only reports online agents; the website itself must still create a handover request and mark a conversation `waiting_human` when it needs an agent.

The website can check whether an agent is currently online with `GET /api/chat/availability` and an `Authorization: Bearer <WEBSITE_SHARED_SECRET>` header. It can queue a conversation through `POST /api/chat/handoff` with a JSON body containing `conversationId` and `reason`; the endpoint creates or reuses the pending handover request and sets the conversation to `waiting_human`. Set `WORKSPACE_CHAT_HANDOFF_URL` in the website's Vercel environment to the deployed workspace URL ending in `/api/chat/handoff`, and add the same private `WEBSITE_SHARED_SECRET` value to both hosting environments. Keep both values server-side; never use a `NEXT_PUBLIC_` prefix.
