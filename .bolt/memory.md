# Project memory

## Product intent & audience

- Internal workspace app (Next.js) for the owner to manage employees, managers, and customers.
- Key feature: live chat connecting website customers directly to human chat agents (AI deferral; owner hasn't paid for AI credits yet).
- Owner's public website confirmed as **www.quozira.com**; the workspace hosts the agent inbox/admin side and now also serves the chat widget to that site.

## Brand personality & voice

- Not yet specified; inferred: practical, service-oriented B2B tooling.

## Visual design & UX direction

- Chat Inbox UX: agent Online/Offline toggle, "Needs a person" flag, Take over button, sidebar badge counts, Chat leads section.
- Visitor chat widget: name/email/message capture, availability check on open; if no agent online, show "team is away" message and save as follow-up lead.
- User Management has a "Live chat" column toggle to designate chat agents; only chat agents can go online.
- Embed approach: dedicated `/embed/chat` page inside the workspace rendering only the chat bubble (no workspace chrome, no login wall), sized 420×600 fixed bottom-right via iframe; frame uses `pointer-events:none` and listens for `postMessage` (`{quoziraChat: "open"}`) so it only captures clicks when the bubble/chat is open.

## Decisions, constraints & rationale

- Built customer→agent pipeline without AI: conversations carry an "AI handling" state so AI can be layered in later without rework.
- Missing chat tables created in the project's actual Supabase database; code repointed from a never-configured second chat database.
- Visitor identity via per-request `x-visitor-token` header on the Supabase client; token stored on conversation so visitors can read their own chat.
- Tables: chat_conversations, chat_messages, chat_agents, chat_handover_requests, agent_presence, chat_leads.
- Widget mounted in workspace layout with server-provided Supabase keys.
- Embedding path chosen: iframe of `/embed/chat` with CSP frame-ancestors locked to quozira.com only (no other site may embed). Owner was given a paste-before-`</body>` snippet for quozira.com referencing the published workspace address.
- Embedding blocked on publish: workspace has no live URL yet, so nothing can be wired to quozira.com until the owner publishes and shares the address.
- Asked owner which platform quozira.com runs on (WordPress/Shopify/Wix etc.) for tailored paste instructions; still unanswered.
- Live chat untested in a real browser end to end; owner should self-test (publish, embed snippet, open quozira.com, send message, take over in Inbox).
- Bubble sits in the iframe's bottom-right; note that it may overlap page content, mitigated by pointer-events gating.

## Open questions & assumptions

- Need the published workspace URL from the owner to finalize/confirm the embed wiring.
- Which platform quozira.com is built on (for exact embed instructions).
- Confirmation that the end-to-end flow works in the browser after publishing.
- Which employees should be chat agents (owner must toggle own account once).
- AI integration deferred until credits are purchased; handover design assumed sufficient.