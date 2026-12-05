import Link from "next/link";
import { UserRoundSearch } from "lucide-react";
import { ChatInboxPolling } from "@/app/(workspace)/chat-inbox/chat-inbox-polling";
import { requireUser } from "@/lib/auth";
import { createChatAdminClient } from "@/lib/supabase/chat-admin";

export const instant = false;

export default async function ChatLeadsPage() {
  await requireUser();
  const chatSupabase = createChatAdminClient();
  const { data: leads, error } = await chatSupabase
    .from("chat_leads")
    .select("id, conversation_id, name, email, created_at")
    .order("created_at", { ascending: false })
    .limit(1000);

  if (error) {
    throw new Error(`Chat leads could not be loaded: ${error.message}`);
  }

  return (
    <div>
      <ChatInboxPolling />
      <Link href="/chat-inbox" className="text-sm font-semibold text-[#1e3a5f] hover:underline">
        ← Back to chat inbox
      </Link>
      <div className="mb-6 mt-4">
        <p className="text-sm font-semibold text-[#1e3a5f]">Customer support</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Chat follow-up leads</h1>
        <p className="mt-1 text-sm text-slate-600">Visitors who asked the team to follow up.</p>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {(leads ?? []).length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center px-6 text-center">
            <UserRoundSearch className="text-slate-400" size={28} />
            <h2 className="mt-3 font-semibold text-slate-900">No follow-up leads yet</h2>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-5 py-3 font-semibold">Name</th>
                  <th className="px-5 py-3 font-semibold">Email</th>
                  <th className="px-5 py-3 font-semibold">Received</th>
                  <th className="px-5 py-3 font-semibold">Conversation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leads?.map((lead) => (
                  <tr key={lead.id}>
                    <td className="px-5 py-4 font-semibold text-slate-900">{lead.name}</td>
                    <td className="px-5 py-4">
                      <a className="text-[#1e3a5f] underline" href={`mailto:${lead.email}`}>{lead.email}</a>
                    </td>
                    <td className="px-5 py-4 text-slate-600">{new Date(lead.created_at).toLocaleString()}</td>
                    <td className="px-5 py-4">
                      <Link
                        href={`/chat-inbox/${lead.conversation_id}`}
                        className="font-semibold text-[#1e3a5f] hover:underline"
                      >
                        Open chat
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
