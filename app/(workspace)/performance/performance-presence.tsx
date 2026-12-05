"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type PerformanceMember = {
  id: string;
  name: string;
  role: string;
  activeProjects: number;
  onHoldProjects: number;
  completedProjects: number;
  lastSeenAt: string | null;
};

const onlineWindowMs = 90_000;

export function PerformancePresence({ members }: { members: PerformanceMember[] }) {
  const router = useRouter();
  const [now, setNow] = useState(0);

  useEffect(() => {
    const supabase = createClient();
    const refresh = () => router.refresh();
    const channel = supabase
      .channel("workspace-presence-dashboard")
      .on("postgres_changes", { event: "*", schema: "public", table: "workspace_presence" }, refresh)
      .subscribe();
    const startClock = window.setTimeout(() => setNow(Date.now()), 0);
    const clock = window.setInterval(() => setNow(Date.now()), 15_000);
    const poll = window.setInterval(refresh, 30_000);

    return () => {
      window.clearTimeout(startClock);
      window.clearInterval(clock);
      window.clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [router]);

  const sortedMembers = [...members].sort((a, b) => {
    const aOnline = now > 0 && a.lastSeenAt !== null && now - Date.parse(a.lastSeenAt) <= onlineWindowMs;
    const bOnline = now > 0 && b.lastSeenAt !== null && now - Date.parse(b.lastSeenAt) <= onlineWindowMs;
    if (aOnline !== bOnline) return Number(bOnline) - Number(aOnline);
    return a.name.localeCompare(b.name);
  });

  return (
    <section className="overflow-hidden rounded-xl border border-[#e1e8ef] bg-white shadow-sm">
      <div className="border-b border-[#edf1f5] px-5 py-4">
        <h2 className="font-bold text-[#102a43]">Team presence and verified workload</h2>
        <p className="mt-1 text-xs text-[#829ab1]">
          Online means the account recently checked in to QUOZIRA. Customer chat availability is managed separately in the Inbox.
        </p>
      </div>
      {sortedMembers.length === 0 ? (
        <p className="p-5 text-sm text-[#627d98]">No active workspace accounts are available.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-[#f8fafb] text-xs uppercase tracking-wide text-[#627d98]">
              <tr>
                <th className="px-5 py-3 font-semibold">Workspace member</th>
                <th className="px-5 py-3 font-semibold">Presence</th>
                <th className="px-5 py-3 font-semibold">Active projects</th>
                <th className="px-5 py-3 font-semibold">On hold</th>
                <th className="px-5 py-3 font-semibold">Completed projects</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf1f5]">
              {sortedMembers.map((member) => {
                const isOnline = now > 0
                  && member.lastSeenAt !== null
                  && now - Date.parse(member.lastSeenAt) <= onlineWindowMs;
                return (
                  <tr key={member.id}>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-[#102a43]">{member.name}</p>
                      <p className="mt-0.5 text-xs capitalize text-[#829ab1]">{member.role}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold ${isOnline ? "bg-[#e8f7f4] text-[#087f71]" : "bg-[#f0f4f7] text-[#627d98]"}`}>
                        <span className={`h-2 w-2 rounded-full ${isOnline ? "bg-emerald-500" : "bg-slate-400"}`} />
                        {isOnline ? "Online in QUOZIRA" : "Offline"}
                      </span>
                      {member.lastSeenAt && (
                        <p className="mt-1 text-[11px] text-[#829ab1]">
                          Last active {new Date(member.lastSeenAt).toLocaleString()}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-[#486581]">{member.activeProjects}</td>
                    <td className="px-5 py-4 text-[#486581]">{member.onHoldProjects}</td>
                    <td className="px-5 py-4 text-[#486581]">{member.completedProjects}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
