import Link from "next/link";
import {
  Bell,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  Megaphone,
  MessageCircleMore,
  MessageSquareText,
  ContactRound,
  Search,
  Settings,
  Users,
  ExternalLink,
} from "lucide-react";
import { logout } from "@/app/actions/auth";
import { requireUser, type WorkspaceRole } from "@/lib/auth";
import { WorkspaceLiveUpdates } from "@/app/(workspace)/workspace-live-updates";
import { WorkspacePresenceHeartbeat } from "@/app/(workspace)/workspace-presence-heartbeat";
import { TawkWidget } from "@/app/(workspace)/tawk-widget";

export const instant = false;

const mainNav = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "My Schedule", href: "/schedule", icon: CalendarDays },
  { label: "Projects", href: "/projects", icon: FolderKanban },
  { label: "Messages", href: "/messages", icon: MessageSquareText },
  { label: "Inbox", href: "/chat-inbox", icon: Inbox },
  { label: "Chat leads", href: "/chat-leads", icon: ContactRound },
  { label: "Employees", href: "/employees", icon: Users, roles: ["administrator", "manager", "supervisor"] },
  { label: "Conversations", href: "/conversations", icon: MessageCircleMore, roles: ["administrator", "manager", "supervisor"] },
];

const managementNav = [
  { label: "Departments & Teams", href: "/departments", icon: Building2, roles: ["administrator", "manager"] },
  { label: "Performance", href: "/performance", icon: BriefcaseBusiness, roles: ["administrator", "manager", "supervisor"] },
  { label: "Reports", href: "/reports", icon: ClipboardCheck },
];

const workspaceNav = [
  { label: "Tasks", href: "/tasks", icon: ClipboardCheck, roles: ["administrator", "manager", "supervisor"] },
  { label: "Announcements", href: "/announcements", icon: Megaphone },
  { label: "Notifications", href: "/notifications", icon: Bell },
  { label: "Tawk.to", href: "https://dashboard.tawk.to", icon: ExternalLink, external: true },
];

const settingsNav = [
  { label: "Tawk.to Integration", href: "/settings/integration", icon: Settings, roles: ["administrator"] },
  { label: "User Management", href: "/settings/users", icon: Users, roles: ["administrator"] },
  { label: "Settings", href: "/settings", icon: Settings, roles: ["administrator", "manager"] },
];

function NavGroup({
  title,
  items,
  role,
}: {
  title: string;
  items: Array<{ label: string; href: string; icon: typeof Users; roles?: string[]; external?: boolean; badge?: number }>;
  role: WorkspaceRole;
}) {
  const visibleItems = items.filter((item) => !item.roles || item.roles.includes(role));
  if (!visibleItems.length) return null;

  return (
    <div className="mt-5">
      <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#829ab1]">{title}</p>
      <nav className="space-y-1" aria-label={title}>
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            item.external ? (
              <a
                key={item.href}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-[#d9e2ec] transition hover:bg-white/7 hover:text-white"
              >
                <Icon size={18} strokeWidth={1.8} />
                <span className="flex-1">{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-[#0b1f33]">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
              </a>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-[#d9e2ec] transition hover:bg-white/7 hover:text-white"
              >
                <Icon size={18} strokeWidth={1.8} />
                <span className="flex-1">{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-[#0b1f33]">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
              </Link>
            )
          );
        })}
      </nav>
    </div>
  );
}

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user, profile } = await requireUser();
  const [
    unreadMessagesResult,
    unreadAnnouncementsResult,
    chatAgentResult,
  ] = await Promise.all([
    supabase
      .from("workspace_messages")
      .select("id", { count: "exact", head: true })
      .eq("recipient_profile_id", user.id)
      .is("read_at", null),
    supabase
      .from("workspace_notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_profile_id", user.id)
      .is("read_at", null),
    supabase
      .from("chat_agents")
      .select("user_id")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle(),
  ]);
  const unreadCount = (unreadMessagesResult.count ?? 0) + (unreadAnnouncementsResult.count ?? 0);
  const notificationSetupError =
    unreadMessagesResult.error?.message ?? unreadAnnouncementsResult.error?.message ?? null;
  const role = profile.role as WorkspaceRole;
  const initials = (profile.full_name ?? "Employee")
    .split(" ")
    .map((part: string) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const tawkPropertyId = process.env.NEXT_PUBLIC_TAWK_PROPERTY_ID ?? "";
  const tawkWidgetId = process.env.NEXT_PUBLIC_TAWK_WIDGET_ID ?? "";
  const tawkIdsAreValid =
    /^[a-f\d]{24}$/i.test(tawkPropertyId) &&
    /^[a-z\d_-]{1,64}$/i.test(tawkWidgetId);
  let chatNeedsPersonCount = 0;
  if (chatAgentResult.data && !chatAgentResult.error) {
    const [waitingResult, handoverResult] = await Promise.all([
      supabase
        .from("chat_conversations")
        .select("id")
        .eq("status", "waiting_human")
        .limit(500),
      supabase
        .from("chat_handover_requests")
        .select("conversation_id")
        .eq("status", "pending")
        .limit(500),
    ]);
    const ids = new Set<string>();
    for (const row of waitingResult.data ?? []) ids.add(row.id);
    for (const row of handoverResult.data ?? []) ids.add(row.conversation_id);
    chatNeedsPersonCount = ids.size;
  }
  const mainNavWithBadge = mainNav.map((item) =>
    item.href === "/chat-inbox"
      ? { ...item, badge: chatNeedsPersonCount }
      : item,
  );

  return (
    <div className="flex min-h-screen bg-[#f4f7f8] text-[#102a43]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-white/5 bg-[#0b1f33] px-3 py-5 lg:flex">
        <Link href="/dashboard" className="mb-6 flex h-11 items-center gap-3 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#087f71] text-sm font-bold text-white">QZ</div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#74c9bd]">Quozira</p>
            <p className="text-sm font-bold text-white">Workspace</p>
          </div>
        </Link>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <NavGroup title="Main" items={mainNavWithBadge} role={role} />
          <NavGroup title="Management" items={managementNav} role={role} />
          <NavGroup title="Workspace" items={workspaceNav} role={role} />
          <NavGroup title="Settings" items={settingsNav} role={role} />
        </div>

        <form action={logout} className="border-t border-white/8 pt-3">
          <button className="h-10 w-full rounded-lg px-3 text-left text-sm font-medium text-[#d9e2ec] hover:bg-white/7">
            Sign out
          </button>
        </form>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:ml-[248px]">
        <header className="sticky top-0 z-20 flex h-[68px] items-center gap-4 border-b border-[#d9e2ec] bg-white px-4 md:px-7">
          <div className="relative max-w-md flex-1">
            <Search className="absolute left-3 top-2.5 text-[#829ab1]" size={17} />
            <input
              aria-label="Search workspace"
              placeholder="Search workspace"
              className="h-10 w-full rounded-lg border border-[#d9e2ec] bg-[#f8fafb] pl-10 pr-3 text-sm outline-none focus:border-[#087f71]"
            />
          </div>
          <WorkspaceLiveUpdates
            userId={user.id}
            unreadCount={unreadCount ?? 0}
            setupError={notificationSetupError}
          />
          <div className="flex items-center gap-3 border-l border-[#d9e2ec] pl-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#087f71] text-xs font-bold text-white">{initials}</div>
            <div className="hidden md:block">
              <p className="max-w-36 truncate text-sm font-bold">{profile.full_name ?? "Employee"}</p>
              <p className="text-xs capitalize text-[#627d98]">{role}</p>
            </div>
            <ChevronDown className="hidden text-[#829ab1] md:block" size={16} />
          </div>
        </header>
        <main className="flex-1 p-4 md:p-7">{children}</main>
        <WorkspacePresenceHeartbeat />
        {tawkIdsAreValid && (
          <TawkWidget propertyId={tawkPropertyId} widgetId={tawkWidgetId} />
        )}
      </div>
    </div>
  );
}
