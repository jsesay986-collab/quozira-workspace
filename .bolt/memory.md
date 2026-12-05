# Project memory

## Product intent & audience

- Internal workspace app (Next.js) for the owner to manage employees, managers, and customers.
- Key feature: live chat connecting website customers directly to human chat agents (AI deferral; owner hasn't paid for AI credits yet).
- Intended to link with the owner's separate public website; the workspace hosts the agent inbox and admin side.

## Brand personality & voice

- Not yet specified; inferred: practical, service-oriented B2B tooling.

## Visual design & UX direction

- Chat Inbox UX: agent Online/Offline toggle, "Needs a person" flag, Take over button, sidebar badge counts, Chat leads section.
- Visitor chat widget: name/email/message capture, availability check on open; if no agent online, show "team is away" message and save as follow-up lead.
- User Management has a "Live chat" column toggle to designate chat agents; only chat agents can go online.

## Decisions, constraints & rationale

- Built customer→agent pipeline without AI: conversations carry an "AI handling" state so AI can be layered in later without rework.
- Missing chat tables created in the project's actual Supabase database; code repointed from a never-configured second chat database.
- Visitor identity via per-request `x-visitor-token` header on the Supabase client; token stored on conversation so visitors can read their own chat.
- Tables: chat_conversations, chat_messages, chat_agents, chat_handover_requests, agent_presence, chat_leads.
- Widget mounted in workspace layout with server-provided Supabase keys.
- Live chat untested in a real browser; owner should self-test (toggle agent, go Online, send test message).
- Embedding widget on the separate public website (copy component + point at this DB) is offered but not yet done.

## Open questions & assumptions

- Confirmation needed that the end-to-end flow works in the browser.
- Whether to package the chat bubble for the owner's external website.
- Which employees should be chat agents (owner must toggle own account once).
- AI integration deferred until credits are purchased; handover design assumed sufficient.