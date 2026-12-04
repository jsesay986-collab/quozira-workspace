"use client";

import { useActionState } from "react";
import { Megaphone } from "lucide-react";
import { publishWorkspaceAnnouncement } from "@/app/actions/announcements";

export function AnnouncementForm({ emailConfigured }: { emailConfigured: boolean }) {
  const [state, formAction, pending] = useActionState(publishWorkspaceAnnouncement, null);

  return (
    <section className="mb-5 rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
      <h2 className="font-bold text-[#102a43]">Share an announcement</h2>
      <p className="mt-1 text-sm text-[#627d98]">
        Everyone in your active organisation can read workspace announcements.
      </p>
      <form action={formAction} className="mt-5 grid gap-4">
        <label className="text-sm font-semibold text-[#334e68]">
          Title
          <input
            name="title"
            required
            minLength={2}
            maxLength={150}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal"
            placeholder="Team update"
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
            placeholder="Write an update for the team..."
          />
        </label>
        <div>
          <label className="flex items-start gap-2 text-sm text-[#486581]">
            <input type="checkbox" name="sendEmail" className="mt-1 accent-[#087f71]" />
            <span>Also email this announcement to active employees</span>
          </label>
          {!emailConfigured && (
            <p className="ml-6 mt-1 text-xs text-[#9a5d00]">
              Email delivery needs the server-only Resend settings; workspace announcements work without them.
            </p>
          )}
        </div>
        {state?.error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>
        )}
        {state?.success && (
          <p role="status" className="rounded-lg bg-[#e8f7f4] p-3 text-sm text-[#087f71]">{state.success}</p>
        )}
        <button
          disabled={pending}
          className="inline-flex h-10 w-fit items-center gap-2 rounded-lg bg-[#087f71] px-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60"
        >
          <Megaphone size={16} />
          {pending ? "Publishing..." : "Publish announcement"}
        </button>
      </form>
    </section>
  );
}
