import Link from "next/link";
import { Bell, Megaphone, MessageSquareText } from "lucide-react";
import { markWorkspaceMessageRead } from "@/app/actions/messages";
import { markWorkspaceNotificationRead } from "@/app/actions/notifications";
import { requireUser } from "@/lib/auth";

export const instant = false;

export default async function NotificationsPage() {
  const { supabase, user } = await requireUser();
  const [notificationsResult, messagesResult] = await Promise.all([
    supabase
      .from("workspace_notifications")
      .select("id, announcement_id, created_at, read_at")
      .eq("recipient_profile_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("workspace_messages")
      .select("id, sender_profile_id, subject, body, created_at, read_at")
      .eq("recipient_profile_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  const announcementIds = [...new Set((notificationsResult.data ?? []).map((item) => item.announcement_id))];
  const senderIds = [...new Set((messagesResult.data ?? []).map((message) => message.sender_profile_id))];
  const [announcementsResult, sendersResult] = await Promise.all([
    announcementIds.length
      ? supabase
          .from("workspace_announcements")
          .select("id, title, body")
          .in("id", announcementIds)
      : Promise.resolve({ data: [], error: null }),
    senderIds.length
      ? supabase.from("profiles").select("id, full_name").in("id", senderIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const announcementById = new Map(
    (announcementsResult.data ?? []).map((announcement) => [announcement.id, announcement]),
  );
  const senderById = new Map(
    (sendersResult.data ?? []).map((sender) => [sender.id, sender.full_name ?? "Workspace member"]),
  );
  const loadError =
    notificationsResult.error?.message ??
    messagesResult.error?.message ??
    announcementsResult.error?.message ??
    sendersResult.error?.message;

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-semibold text-[#087f71]">Workspace</p>
        <h1 className="mt-1 text-2xl font-bold text-[#102a43]">Notifications</h1>
        <p className="mt-1 text-sm text-[#627d98]">
          New announcements and private messages sent to your account.
        </p>
      </div>

      {loadError && (
        <section role="alert" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Notifications could not be fully loaded. An administrator may need to apply the latest workspace migration.
          <span className="mt-2 block text-xs">{loadError}</span>
        </section>
      )}

      <section className="mb-5 overflow-hidden rounded-xl border border-[#e1e8ef] bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-[#edf1f5] px-5 py-4">
          <Megaphone className="text-[#087f71]" size={18} />
          <h2 className="font-bold text-[#102a43]">Announcements</h2>
        </div>
        {(notificationsResult.data ?? []).length === 0 ? (
          <p className="p-5 text-sm text-[#627d98]">You have no announcement notifications.</p>
        ) : (
          <ul className="divide-y divide-[#edf1f5]">
            {notificationsResult.data?.map((notification) => {
              const announcement = announcementById.get(notification.announcement_id);
              if (!announcement) return null;
              return (
                <li key={notification.id} className={`p-5 ${!notification.read_at ? "bg-[#f0fbf8]" : ""}`}>
                  <p className="font-semibold text-[#102a43]">{announcement.title}</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#486581]">{announcement.body}</p>
                  <time className="mt-2 block text-xs text-[#829ab1]">
                    {new Date(notification.created_at).toLocaleString()}
                  </time>
                  {!notification.read_at && (
                    <form action={markWorkspaceNotificationRead} className="mt-3">
                      <input type="hidden" name="notificationId" value={notification.id} />
                      <button className="text-sm font-semibold text-[#087f71] hover:underline">Mark as read</button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-[#e1e8ef] bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-[#edf1f5] px-5 py-4">
          <MessageSquareText className="text-[#087f71]" size={18} />
          <h2 className="font-bold text-[#102a43]">Private messages</h2>
        </div>
        {(messagesResult.data ?? []).length === 0 ? (
          <p className="p-5 text-sm text-[#627d98]">You have no private messages.</p>
        ) : (
          <ul className="divide-y divide-[#edf1f5]">
            {messagesResult.data?.map((message) => (
              <li key={message.id} className={`p-5 ${!message.read_at ? "bg-[#f0fbf8]" : ""}`}>
                <p className="font-semibold text-[#102a43]">{message.subject}</p>
                <p className="mt-1 text-xs text-[#829ab1]">From {senderById.get(message.sender_profile_id) ?? "Workspace member"}</p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#486581]">{message.body}</p>
                <time className="mt-2 block text-xs text-[#829ab1]">
                  {new Date(message.created_at).toLocaleString()}
                </time>
                <div className="mt-3 flex flex-wrap gap-4">
                  {!message.read_at && (
                    <form action={markWorkspaceMessageRead}>
                      <input type="hidden" name="messageId" value={message.id} />
                      <button className="text-sm font-semibold text-[#087f71] hover:underline">Mark as read</button>
                    </form>
                  )}
                  <Link href="/messages" className="text-sm font-semibold text-[#087f71] hover:underline">
                    Open Messages
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="mt-4 flex items-center gap-2 text-xs text-[#829ab1]">
        <Bell size={14} /> Notifications are private to your workspace account.
      </p>
    </div>
  );
}
