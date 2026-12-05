import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { updateChatConversationStatus } from "@/app/actions/chat-inbox";
import { ChatInboxPolling } from "@/app/(workspace)/chat-inbox/chat-inbox-polling";
import { ChatReplyForm } from "@/app/(workspace)/chat-inbox/reply-form";
import { requireUser } from "@/lib/auth";
import { createChatAdminClient } from "@/lib/supabase/chat-admin";

export const instant = false;

async function loadConversationMessages(
  chatSupabase: ReturnType<typeof createChatAdminClient>,
  conversationId: string,
) {
  const messages: Array<{
    id: string;
    sender_type: string;
    content: string;
    created_at: string;
  }> = [];
  const pageSize = 1000;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await chatSupabase
      .from("chat_messages")
      .select("id, sender_type, content, created_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) {
      throw new Error(`The conversation history could not be loaded: ${error.message}`);
    }

    messages.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }

  return messages;
}

export default async function ChatConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  await requireUser();
  const { conversationId } = await params;
  const parsedId = z.uuid().safeParse(conversationId);
  if (!parsedId.success) notFound();

  const chatSupabase = createChatAdminClient();
  const { data: conversation, error } = await chatSupabase
    .from("chat_conversations")
    .select("id, language, source_page, status, last_message_at, created_at")
    .eq("id", parsedId.data)
    .maybeSingle();

  if (error) {
    throw new Error(`The conversation could not be loaded: ${error.message}`);
  }
  if (!conversation) notFound();

  const messages = await loadConversationMessages(chatSupabase, parsedId.data);
  const canReply = conversation.status === "human_handling";

  return (
    <div>
      <ChatInboxPolling />
      <Link href="/chat-inbox" className="text-sm font-semibold text-[#1e3a5f] hover:underline">
        ← Back to chat inbox
      </Link>
      <div className="mb-5 mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#1e3a5f]">Customer conversation</p>
          <h1 className="mt-1 break-all text-xl font-bold text-slate-900">{conversation.id}</h1>
          <p className="mt-2 text-sm text-slate-600">
            {(conversation.language || "unknown").toUpperCase()} · {conversation.source_page || "Website"}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Status: <span className="font-semibold capitalize">{conversation.status.replace("_", " ")}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <form action={updateChatConversationStatus.bind(null, "human_handling")}>
            <input type="hidden" name="conversationId" value={conversation.id} />
            <button className="h-10 rounded-lg bg-[#1e3a5f] px-3 text-sm font-semibold text-white hover:bg-[#152b47]">
              Take over
            </button>
          </form>
          <form action={updateChatConversationStatus.bind(null, "ai_handling")}>
            <input type="hidden" name="conversationId" value={conversation.id} />
            <button className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50">
              Hand back to AI
            </button>
          </form>
          <form action={updateChatConversationStatus.bind(null, "closed")}>
            <input type="hidden" name="conversationId" value={conversation.id} />
            <button className="h-10 rounded-lg bg-red-700 px-3 text-sm font-semibold text-white hover:bg-red-800">
              Close
            </button>
          </form>
        </div>
      </div>

      <section className="flex min-h-[65vh] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 md:p-6">
          {messages.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">There are no messages in this conversation yet.</p>
          ) : (
            messages.map((message) => {
              const isStaff = message.sender_type === "agent";
              const isSystem = message.sender_type === "system";
              return (
                <div
                  key={message.id}
                  className={`flex ${isSystem ? "justify-center" : isStaff ? "justify-end" : "justify-start"}`}
                >
                  <article
                    className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                      isSystem
                        ? "bg-slate-200 text-slate-700"
                        : isStaff
                          ? "rounded-br-sm bg-[#1e3a5f] text-white"
                          : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
                    }`}
                  >
                    <p className="mb-1 text-xs font-semibold opacity-75">
                      {isSystem ? "System" : isStaff ? "Agent" : message.sender_type === "ai" ? "Ben" : "Customer"}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm">{message.content}</p>
                    <time className="mt-2 block text-right text-[10px] opacity-70" dateTime={message.created_at}>
                      {new Date(message.created_at).toLocaleString()}
                    </time>
                  </article>
                </div>
              );
            })
          )}
        </div>
        <ChatReplyForm conversationId={conversation.id} canReply={canReply} />
      </section>
    </div>
  );
}
