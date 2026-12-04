"use client";

import { useActionState } from "react";
import { Send } from "lucide-react";
import { sendWorkspaceMessage } from "@/app/actions/messages";

type RecipientOption = { id: string; name: string; role: string };

export function MessageForm({
  recipients,
  canEmail,
  emailConfigured,
}: {
  recipients: RecipientOption[];
  canEmail: boolean;
  emailConfigured: boolean;
}) {
  const [state, formAction, pending] = useActionState(sendWorkspaceMessage, null);

  return (
    <section className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
      <h2 className="font-bold text-[#102a43]">Send a private message</h2>
      <p className="mt-1 text-sm text-[#627d98]">
        Messages are visible only to you and the selected recipient.
      </p>
      <form action={formAction} className="mt-5 grid gap-4">
        <label className="text-sm font-semibold text-[#334e68]">
          To
          <select
            name="recipientProfileId"
            required
            defaultValue=""
            className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] bg-white px-3 font-normal"
          >
            <option value="" disabled>Select a coworker</option>
            {recipients.map((recipient) => (
              <option key={recipient.id} value={recipient.id}>
                {recipient.name} — {recipient.role}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold text-[#334e68]">
          Subject
          <input
            name="subject"
            required
            minLength={2}
            maxLength={150}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal"
            placeholder="A quick update"
          />
        </label>
        <label className="text-sm font-semibold text-[#334e68]">
          Message
          <textarea
            name="body"
            required
            maxLength={5000}
            rows={4}
            className="mt-1.5 w-full rounded-lg border border-[#d9e2ec] px-3 py-2 font-normal"
            placeholder="Write your message..."
          />
        </label>
        {canEmail && (
          <div>
            <label className="flex items-start gap-2 text-sm text-[#486581]">
              <input type="checkbox" name="sendEmail" className="mt-1 accent-[#087f71]" />
              <span>Email a copy to the employee (select an employee above)</span>
            </label>
            {!emailConfigured && (
              <p className="ml-6 mt-1 text-xs text-[#9a5d00]">
                Email delivery needs the server-only Resend settings; private in-app messages work without them.
              </p>
            )}
          </div>
        )}
        {state?.error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {state.error}
          </p>
        )}
        {state?.success && (
          <p role="status" className="rounded-lg bg-[#e8f7f4] p-3 text-sm text-[#087f71]">
            {state.success}
          </p>
        )}
        <button
          disabled={pending || recipients.length === 0}
          className="inline-flex h-10 w-fit items-center gap-2 rounded-lg bg-[#087f71] px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Send size={16} />
          {pending ? "Sending..." : "Send message"}
        </button>
        {recipients.length === 0 && (
          <p className="text-sm text-[#627d98]">There are no active workspace members you can message yet.</p>
        )}
      </form>
    </section>
  );
}
