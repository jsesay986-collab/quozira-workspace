"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

export function WorkspacePresenceHeartbeat() {
  useEffect(() => {
    const supabase = createClient();
    let active = true;

    const beat = async () => {
      try {
        const { error } = await supabase.rpc("touch_workspace_presence");
        if (error && active) {
          console.error("QUOZIRA presence could not be updated:", error.message);
        }
      } catch (error) {
        if (active) {
          console.error("QUOZIRA presence request failed:", error);
        }
      }
    };

    void beat();
    const timer = window.setInterval(() => void beat(), 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return null;
}
