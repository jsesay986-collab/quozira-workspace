"use client";

import Link from "next/link";
import { Bell, BellRing, MessageSquareText, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function WorkspaceLiveUpdates({
  userId,
  unreadCount,
  setupError,
  isChatAgent = false,
}: {
  userId: string;
  unreadCount: number;
  setupError: string | null;
  isChatAgent?: boolean;
}) {
  const router = useRouter();
  const [chatNotice, setChatNotice] = useState<{ id: number; conversationId: string } | null>(null);
  const [chatAlertError, setChatAlertError] = useState("");
  const notifiedConversations = useRef(new Map<string, number>());

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let noticeTimer: ReturnType<typeof setTimeout> | undefined;
    let previousPendingHandoverIds: Set<string> | null = null;
    const refreshSoon = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => router.refresh(), 250);
    };
    const notifyChat = (conversationId: string) => {
      const now = Date.now();
      const lastNotifiedAt = notifiedConversations.current.get(conversationId);
      if (lastNotifiedAt && now - lastNotifiedAt < 8_000) return;
      notifiedConversations.current.set(conversationId, now);
      for (const [id, notifiedAt] of notifiedConversations.current) {
        if (now - notifiedAt > 60_000) notifiedConversations.current.delete(id);
      }

      setChatNotice({ id: now, conversationId });
      if (noticeTimer) clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => setChatNotice(null), 12_000);
      if (
        document.visibilityState === "hidden" &&
        typeof Notification !== "undefined" &&
        Notification.permission === "granted"
      ) {
        new Notification("New website chat activity", {
          body: "A customer message needs your attention. Open the Inbox to respond.",
          tag: `quozira-chat-${conversationId}`,
        });
      }
      refreshSoon();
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
      );

    if (isChatAgent) {
      channel
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "chat_messages" },
          (payload) => {
            const message = payload.new as { conversation_id?: string; sender_type?: string };
            if (message.sender_type === "customer" && message.conversation_id) {
              notifyChat(message.conversation_id);
            }
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "chat_conversations" },
          (payload) => {
            const conversation = payload.new as { id?: string; status?: string };
            const previous = payload.old as { status?: string };
            if (
              conversation.id &&
              conversation.status === "waiting_human" &&
              (payload.eventType === "INSERT" || previous.status !== "waiting_human")
            ) {
              notifyChat(conversation.id);
            }
          },
        );
    }

    channel.subscribe((status) => {
      if (!isChatAgent || !active) return;
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        setChatAlertError("Live chat alerts could not connect. The Inbox still refreshes every 10 seconds.");
      } else if (status === "SUBSCRIBED") {
        setChatAlertError("");
      }
    });

    if (isChatAgent) {
      const pollPendingHandovers = async () => {
        const { data, error } = await supabase
          .from("chat_handover_requests")
          .select("id, conversation_id")
          .eq("status", "pending")
          .limit(500);
        if (!active) return;
        if (error) {
          setChatAlertError(`Pending chat requests could not be checked: ${error.message}`);
          return;
        }
        setChatAlertError("");
        const rows = data ?? [];
        const currentIds = new Set(rows.map((request) => request.id));
        if (previousPendingHandoverIds) {
          for (const request of rows) {
            if (!previousPendingHandoverIds.has(request.id)) {
              notifyChat(request.conversation_id);
            }
          }
        }
        previousPendingHandoverIds = currentIds;
      };

      void pollPendingHandovers();
      const chatPoll = window.setInterval(() => {
        void pollPendingHandovers();
        router.refresh();
      }, 10_000);
      window.addEventListener("focus", refreshSoon);

      const poll = window.setInterval(() => router.refresh(), 30_000);
      window.addEventListener("focus", refreshSoon);

      return () => {
        active = false;
        if (refreshTimer) clearTimeout(refreshTimer);
        if (noticeTimer) clearTimeout(noticeTimer);
        window.clearInterval(chatPoll);
        window.clearInterval(poll);
        window.removeEventListener("focus", refreshSoon);
        void supabase.removeChannel(channel);
      };
    }

    const poll = window.setInterval(() => router.refresh(), 30_000);
    window.addEventListener("focus", refreshSoon);

    return () => {
      active = false;
      if (refreshTimer) clearTimeout(refreshTimer);
      window.clearInterval(poll);
      window.removeEventListener("focus", refreshSoon);
      void supabase.removeChannel(channel);
    };
  }, [isChatAgent, router, userId]);

  const label = setupError
    ? "Notifications are unavailable until the workspace migrations are applied."
    : `${unreadCount} unread workspace notification${unreadCount === 1 ? "" : "s"}`;

  return (
    <>
      <div className="flex items-center gap-1">
        {isChatAgent && (
          <button
            type="button"
            aria-label="Enable desktop chat notifications"
            title="Enable desktop chat notifications"
            onClick={() => {
              if (typeof Notification === "undefined") {
                setChatAlertError("Desktop notifications are not supported by this browser.");
                return;
              }
              if (Notification.permission === "denied") {
                setChatAlertError("Desktop notifications are blocked. Allow them for this site in your browser settings.");
                return;
              }
              void Notification.requestPermission().then((permission) => {
                setChatAlertError(
                  permission === "granted"
                    ? ""
                    : "Desktop notification permission was not granted. In-app chat alerts will still appear.",
                );
              });
            }}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#486581] hover:bg-[#f0f4f7]"
          >
            <BellRing size={19} />
          </button>
        )}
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
      </div>
      {isChatAgent && chatNotice && (
        <div
          key={chatNotice.id}
          role="status"
          className="fixed bottom-4 right-4 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-[#d9e2ec] bg-white p-4 shadow-xl"
        >
          <MessageSquareText className="mt-0.5 shrink-0 text-[#1e3a5f]" size={20} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-[#102a43]">New website chat activity</p>
            <p className="mt-1 text-sm text-[#627d98]">A customer has sent a message or requested an agent.</p>
            <Link
              href={`/chat-inbox?conversation=${encodeURIComponent(chatNotice.conversationId)}`}
              className="mt-2 inline-flex text-sm font-semibold text-[#1e3a5f] hover:underline"
            >
              Open Inbox
            </Link>
          </div>
          <button
            type="button"
            aria-label="Dismiss chat alert"
            onClick={() => setChatNotice(null)}
            className="text-[#829ab1] hover:text-[#102a43]"
          >
            <X size={17} />
          </button>
        </div>
      )}
      {isChatAgent && chatAlertError && (
        <div
          role="alert"
          className={`fixed right-4 z-50 max-w-sm rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 shadow-lg ${chatNotice ? "bottom-24" : "bottom-4"}`}
        >
          {chatAlertError}
        </div>
      )}
    </>
  );
}
