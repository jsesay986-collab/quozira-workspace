"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

export function WorkspaceLiveUpdates({
  userId,
  unreadCount,
  setupError,
}: {
  userId: string;
  unreadCount: number;
  setupError: string | null;
}) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const refreshSoon = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => router.refresh(), 250);
    };

    const channel = supabase
      .channel(`workspace-live:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "workspace_messages",
          filter: `recipient_profile_id=eq.${userId}`,
        },
        refreshSoon,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "workspace_notifications",
          filter: `recipient_profile_id=eq.${userId}`,
        },
        refreshSoon,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "workspace_project_assignments",
          filter: `employee_profile_id=eq.${userId}`,
        },
        refreshSoon,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "workspace_projects" },
        refreshSoon,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "workspace_announcements" },
        refreshSoon,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "employee_schedules" },
        refreshSoon,
      )
      .subscribe();

    const poll = window.setInterval(() => router.refresh(), 30_000);
    window.addEventListener("focus", refreshSoon);

    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      window.clearInterval(poll);
      window.removeEventListener("focus", refreshSoon);
      void supabase.removeChannel(channel);
    };
  }, [router, userId]);

  const label = setupError
    ? "Notifications are unavailable until the workspace migrations are applied."
    : `${unreadCount} unread workspace notification${unreadCount === 1 ? "" : "s"}`;

  return (
    <Link
      href="/notifications"
      aria-label={label}
      title={label}
      className="relative flex h-10 w-10 items-center justify-center rounded-lg text-[#486581] hover:bg-[#f0f4f7]"
    >
      <Bell size={20} />
      {setupError ? (
        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-500" />
      ) : unreadCount > 0 ? (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      ) : null}
    </Link>
  );
}
