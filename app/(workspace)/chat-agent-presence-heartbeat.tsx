"use client";

import { useEffect } from "react";
import { refreshChatAgentPresence } from "@/app/actions/chat-inbox";

export function ChatAgentPresenceHeartbeat() {
  useEffect(() => {
    let active = true;

    const checkIn = async () => {
      try {
        const result = await refreshChatAgentPresence();
        if (active && result.error) {
          console.error("Chat agent presence could not be refreshed:", result.error);
        }
      } catch (error) {
        if (active) {
          console.error("Chat agent presence check-in failed:", error);
        }
      }
    };

    void checkIn();
    const timer = window.setInterval(() => void checkIn(), 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return null;
}
