"use client";

import { useState, useTransition } from "react";
import { setChatAgentPresence } from "@/app/actions/chat-inbox";

export function AgentPresenceSwitch({ initiallyOnline }: { initiallyOnline: boolean }) {
  const [isOnline, setIsOnline] = useState(initiallyOnline);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    const nextStatus = !isOnline;
    setError("");
    startTransition(() => {
      void setChatAgentPresence(nextStatus)
        .then((result) => {
          if (result.error) {
            setError(result.error);
            return;
          }
          setIsOnline(result.isOnline);
        })
        .catch(() => setError("Your online status could not be saved. Try again."));
    });
  };

  return (
    <div>
      <button
        type="button"
        role="switch"
        aria-checked={isOnline}
        onClick={toggle}
        disabled={pending}
        className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-60 ${
          isOnline ? "bg-emerald-700 hover:bg-emerald-800" : "bg-[#1e3a5f] hover:bg-[#152b47]"
        }`}
      >
        <span className={`h-2.5 w-2.5 rounded-full ${isOnline ? "bg-emerald-200" : "bg-slate-300"}`} />
        {pending ? "Saving..." : isOnline ? "I’m online" : "I’m offline"}
      </button>
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}
