"use client";

import { useActionState } from "react";
import { setChatAgentAccess } from "@/app/actions/chat-agents";

export function ChatAgentToggle({
  profileId,
  isAgent,
  disabled,
}: {
  profileId: string;
  isAgent: boolean;
  disabled: boolean;
}) {
  const [state, action, pending] = useActionState(
    async (previous: { error?: string; success?: string } | null, formData: FormData) =>
      setChatAgentAccess(previous, formData),
    null,
  );

  return (
    <form action={action} className="flex flex-col items-start gap-1">
      <input type="hidden" name="profileId" value={profileId} />
      <input type="hidden" name="isAgent" value={String(!isAgent)} />
      <button
        type="submit"
        disabled={disabled || pending}
        className={`rounded-lg px-3 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
          isAgent
            ? "border border-[#d9e2ec] text-[#486581] hover:bg-[#f8fafb]"
            : "bg-[#087f71] text-white hover:bg-[#06695f]"
        }`}
      >
        {pending ? "Saving..." : isAgent ? "Remove chat agent" : "Make chat agent"}
      </button>
      {state?.error && <span role="alert" className="max-w-40 text-xs text-red-700">{state.error}</span>}
      {state?.success && <span role="status" className="max-w-40 text-xs text-[#087f71]">{state.success}</span>}
    </form>
  );
}
