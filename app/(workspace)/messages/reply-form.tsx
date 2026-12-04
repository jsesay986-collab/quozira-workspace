"use client";

import { useActionState } from "react";
import { Send } from "lucide-react";
import { sendWorkspaceMessage } from "@/app/actions/messages";

export function ReplyForm({
  recipientProfileId,
  replyTo,
  subject,
}: {
  recipientProfileId: string;
  replyTo: string;
  subject: string;
}) {
  const [state, formAction, pending] = useActionState(sendWorkspaceMessage, null);

  return (
    <details className="mt-4">
      <summary className="cursor-pointer text-sm font-semibold text-[#087f71]">Reply</summary>
      <form action={formAction} className="mt-3 grid gap-3">
        <input type="hidden" name="recipientProfileId" value={recipientProfileId} />
        <input type="hidden" name="replyTo" value={replyTo} />
        <label className="text-sm font-semibold text-[#334e68]">
          Subject
          <input
            name="subject"
            required
            minLength={2}
            maxLength={150}
            defaultValue={subject.toLowerCase().startsWith("re:") ? subject : `Re: ${subject}`}
            className="mt-1 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal"
          />
        </label>
        <label className="text-sm font-semibold text-[#334e68]">
          Your reply
          <textarea
            name="body"
            required
            maxLength={5000}
            rows={3}
            className="mt-1 w-full rounded-lg border border-[#d9e2ec] px-3 py-2 font-normal"
            placeholder="Write a reply..."
          />
        </label>
        {state?.error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>
        )}
        {state?.success && (
          <p role="status" className="rounded-lg bg-[#e8f7f4] p-3 text-sm text-[#087f71]">{state.success}</p>
        )}
        <button
          disabled={pending}
          className="inline-flex h-9 w-fit items-center gap-2 rounded-lg bg-[#087f71] px-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          <Send size={15} />
          {pending ? "Sending..." : "Send reply"}
        </button>
      </form>
    </details>
  );
}
