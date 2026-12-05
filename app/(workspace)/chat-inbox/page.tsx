import Link from "next/link";
import { Inbox } from "lucide-react";
import { ChatInboxPolling } from "@/app/(workspace)/chat-inbox/chat-inbox-polling";
import { AgentPresenceSwitch } from "@/app/(workspace)/chat-inbox/agent-presence-switch";
import { requireUser } from "@/lib/auth";
import {
  createChatAdminClient,
  getChatAgentOnlineStatus,
} from "@/lib/supabase/chat-admin";

export const instant = false;

const conversationStatuses = [
  "ai_handling",
  "waiting_human",
  "human_handling",
  "closed",
] as const;

type ChatStatus = (typeof conversationStatuses)[number];

export default async function ChatInboxPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { user } = await requireUser();
  const params = await searchParams;
  const selectedStatus = conversationStatuses.includes(params.status as ChatStatus)
    ? (params.status as ChatStatus)
    : "all";
  const chatSupabase = createChatAdminClient();
  let conversationsQuery = chatSupabase
    .from("chat_conversations")
    .select("id, language, source_page, status, last_message_at, created_at")
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(1000);

  if (selectedStatus !== "all") {
    conversationsQuery = conversationsQuery.eq("status", selectedStatus);
  }

  const [conversationsResult, waitingCountResult, presenceResult] = await Promise.all([
    conversationsQuery,
    chatSupabase
      .from("chat_conversations")
      .select("id", { count: "exact", head: true })
      .eq("status", "waiting_human"),
    getChatAgentOnlineStatus(user.id),
  ]);
  const loadError =
    conversationsResult.error?.message ??
    waitingCountResult.error?.message ??
    presenceResult.error;

  if (loadError) {
    throw new Error(`The chat inbox could not be loaded: ${loadError}`);
  }

  const initiallyOnline = presenceResult.isOnline;

  return (
    <div>
      <ChatInboxPolling />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#1e3a5f]">Customer support</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Chat inbox</h1>
          <p className="mt-1 text-sm text-slate-600">
            {waitingCountResult.count ?? 0} conversation(s) waiting for an agent.
          </p>
        </div>
        <AgentPresenceSwitch initiallyOnline={initiallyOnline} />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Conversation status filter" className="flex flex-wrap gap-2">
          <Link
            href="/chat-inbox"
            aria-current={selectedStatus === "all" ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
              selectedStatus === "all" ? "bg-[#1e3a5f] text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"
            }`}
          >
            All
          </Link>
          {conversationStatuses.map((status) => (
            <Link
              key={status}
              href={`/chat-inbox?status=${status}`}
              aria-current={selectedStatus === status ? "page" : undefined}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                selectedStatus === status ? "bg-[#1e3a5f] text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"
              }`}
            >
              {status.replace("_", " ")}
            </Link>
          ))}
        </nav>
        <Link href="/chat-leads" className="text-sm font-semibold text-[#1e3a5f] hover:underline">
          View follow-up leads
        </Link>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {(conversationsResult.data ?? []).length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center px-6 text-center">
            <Inbox className="text-slate-400" size={28} />
            <h2 className="mt-3 font-semibold text-slate-900">No conversations found</h2>
            <p className="mt-1 text-sm text-slate-600">New website conversations will appear here.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {conversationsResult.data?.map((conversation) => (
              <Link
                key={conversation.id}
                href={`/chat-inbox/${conversation.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-900">
                      {conversation.source_page || "Website conversation"}
                    </p>
                    {conversation.status === "waiting_human" && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
                        Waiting for an agent
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-sm text-slate-600">
                    Language: {(conversation.language || "unknown").toUpperCase()} · {conversation.status.replace("_", " ")}
                  </p>
                </div>
                <time
                  className="text-xs text-slate-500"
                  dateTime={conversation.last_message_at ?? conversation.created_at}
                >
                  {new Date(conversation.last_message_at ?? conversation.created_at).toLocaleString()}
                </time>
              </Link>
            ))}
          </div>
        )}
      </section>
      <p className="mt-3 text-xs text-slate-500">The inbox refreshes automatically every 3 seconds.</p>
    </div>
  );
}
