"use client";

import { useActionState } from "react";
import {
  replyToChatConversation,
  type ChatReplyState,
} from "@/app/actions/chat-inbox";

export function ChatReplyForm({
  conversationId,
  canReply,
}: {
  conversationId: string;
  canReply: boolean;
}) {
  const [state, formAction, pending] = useActionState<ChatReplyState, FormData>(
    replyToChatConversation,
    null,
  );

  return (
    <form action={formAction} className="border-t border-slate-200 bg-white p-4">
      <input type="hidden" name="conversationId" value={conversationId} />
      <label htmlFor="agent-reply" className="sr-only">Reply to customer</label>
      <textarea
        id="agent-reply"
        name="content"
        required
        maxLength={4000}
        rows={3}
        disabled={!canReply || pending}
        placeholder={canReply ? "Write a reply..." : "Take over this conversation before replying."}
        className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#1e3a5f] disabled:bg-slate-100"
      />
      {state?.error && <p role="alert" className="mt-2 text-sm text-red-700">{state.error}</p>}
      {state?.success && <p role="status" className="mt-2 text-sm text-emerald-700">{state.success}</p>}
      <div className="mt-3 flex justify-end">
        <button
          type="submit"
          disabled={!canReply || pending}
          className="h-10 rounded-lg bg-[#1e3a5f] px-4 text-sm font-semibold text-white hover:bg-[#152b47] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Sending..." : "Send reply"}
        </button>
      </div>
    </form>
  );
}
