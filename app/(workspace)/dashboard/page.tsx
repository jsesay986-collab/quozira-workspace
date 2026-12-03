import { Activity, MessageCircleMore, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";

export const instant = false;

export default async function DashboardPage() {
  const { supabase } = await requireUser();
  const { count: employeeCount, error } = await supabase
    .from("employees")
    .select("id", { count: "exact", head: true })
    .eq("employment_status", "active");

  const cards = [
    { label: "Active employees", value: error ? "Unavailable" : String(employeeCount ?? 0), icon: Users, tone: "bg-[#e8f7f4] text-[#087f71]" },
    { label: "Active conversations", value: "Unavailable", icon: MessageCircleMore, tone: "bg-[#edf4ff] text-[#3366cc]" },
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
          return (
            <section key={card.label} className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-[#627d98]">{card.label}</p>
                  <p className="mt-3 text-2xl font-bold text-[#102a43]">{card.value}</p>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${card.tone}`}>
                  <Icon size={20} />
                </div>
              </div>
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
