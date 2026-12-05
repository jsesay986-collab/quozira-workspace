import Link from "next/link";
import { Activity, ArrowRight, CalendarDays, MessageCircleMore, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";

export const instant = false;

export default async function DashboardPage() {
  const { supabase, user, profile } = await requireUser();

  if (profile.role === "employee") {
    const { data: shifts, error: scheduleError } = await supabase
      .from("employee_schedules")
      .select("id, title, starts_at, ends_at")
      .eq("employee_profile_id", user.id)
      .gte("ends_at", new Date().toISOString())
      .order("starts_at", { ascending: true })
      .limit(3);

    return (
      <div>
        <p className="text-sm font-semibold text-[#087f71]">Your workspace</p>
        <h1 className="mt-1 text-2xl font-bold text-[#102a43]">
          Welcome, {profile.full_name?.split(" ")[0] ?? "team member"}
        </h1>
        <p className="mt-2 text-sm text-[#627d98]">
          Your workspace home for shifts and customer support.
        </p>

        <div className="mt-6 grid gap-5 xl:grid-cols-2">
          <section className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CalendarDays className="text-[#087f71]" size={19} />
                <h2 className="font-bold text-[#102a43]">Your next shifts</h2>
              </div>
              <Link href="/schedule" className="inline-flex items-center gap-1 text-sm font-semibold text-[#087f71]">
                Full schedule <ArrowRight size={15} />
              </Link>
            </div>
            {scheduleError ? (
              <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                Your schedule is not available yet. Ask your administrator to apply the schedule setup.
              </p>
            ) : shifts?.length ? (
              <ul className="mt-4 divide-y divide-[#edf1f5]">
                {shifts.map((shift) => (
                  <li key={shift.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="font-semibold text-[#102a43]">{shift.title}</p>
                    <p className="mt-1 text-sm text-[#627d98]">
                      {new Date(shift.starts_at).toLocaleString()} – {new Date(shift.ends_at).toLocaleTimeString()}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-[#627d98]">No shifts have been assigned yet.</p>
            )}
          </section>

          <section className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <MessageCircleMore className="text-[#087f71]" size={19} />
              <h2 className="font-bold text-[#102a43]">Customer support</h2>
            </div>
            <p className="mt-3 text-sm leading-6 text-[#627d98]">
              Read and reply to customer messages sent through the Quozira website chat.
            </p>
            <Link
              href="/chat-inbox"
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[#087f71] px-4 text-sm font-semibold text-white hover:bg-[#06695f]"
            >
              Open Chat Inbox <ArrowRight size={16} />
            </Link>
          </section>
        </div>
      </div>
    );
  }

  const [employeesResult, chatAgentResult] = await Promise.all([
    supabase
      .from("employees")
      .select("id", { count: "exact", head: true })
      .eq("employment_status", "active"),
    supabase
      .from("chat_agents")
      .select("user_id")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle(),
  ]);
  let activeConversationValue = chatAgentResult.error ? "Unavailable" : "Chat access not set up";
  if (chatAgentResult.data) {
    const activeConversationsResult = await supabase
      .from("chat_conversations")
      .select("id", { count: "exact", head: true })
      .neq("status", "closed");
    activeConversationValue = activeConversationsResult.error
      ? "Unavailable"
      : String(activeConversationsResult.count ?? 0);
  }

  const cards = [
    { label: "Active employees", value: employeesResult.error ? "Unavailable" : String(employeesResult.count ?? 0), icon: Users, tone: "bg-[#e8f7f4] text-[#087f71]" },
    { label: "Active conversations", value: activeConversationValue, icon: MessageCircleMore, tone: "bg-[#edf4ff] text-[#3366cc]", href: "/chat-inbox" },
    { label: "Recent activity", value: "No activity", icon: Activity, tone: "bg-[#fff4e5] text-[#b76e00]" },
  ];

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-semibold text-[#087f71]">Overview</p>
        <h1 className="mt-1 text-2xl font-bold text-[#102a43]">Dashboard</h1>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          const content = (
            <>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-[#627d98]">{card.label}</p>
                  <p className="mt-3 text-2xl font-bold text-[#102a43]">{card.value}</p>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${card.tone}`}>
                  <Icon size={20} />
                </div>
              </div>
              {card.href && <p className="mt-2 text-xs font-semibold text-[#1e3a5f]">Open Inbox</p>}
            </>
          );
          return card.href ? (
            <Link
              key={card.label}
              href={card.href}
              className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm transition hover:border-[#9fb3c8] hover:shadow"
            >
              {content}
            </Link>
          ) : (
            <section key={card.label} className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
              {content}
            </section>
          );
        })}
      </div>
      <section className="mt-5 rounded-xl border border-[#e1e8ef] bg-white p-6 shadow-sm">
        <h2 className="font-bold text-[#102a43]">Recent activity</h2>
        <div className="mt-5 flex min-h-36 items-center justify-center rounded-lg border border-dashed border-[#d9e2ec] bg-[#fafcfd]">
          <p className="text-sm text-[#829ab1]">No verified activity records are available yet.</p>
        </div>
      </section>
    </div>
  );
}
