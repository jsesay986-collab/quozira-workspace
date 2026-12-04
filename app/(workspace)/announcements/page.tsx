import { Megaphone } from "lucide-react";
import { AnnouncementForm } from "@/app/(workspace)/announcements/announcement-form";
import { requireUser } from "@/lib/auth";
import { isWorkspaceEmailConfigured } from "@/lib/email";

export const instant = false;

export default async function AnnouncementsPage() {
  const { supabase, profile } = await requireUser();
  const canPublish = ["administrator", "manager", "supervisor"].includes(profile.role);
  const { data: announcements, error } = await supabase
    .from("workspace_announcements")
    .select("id, title, body, created_by, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const authorIds = [...new Set((announcements ?? []).map((announcement) => announcement.created_by))];
  const authorsResult = authorIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", authorIds)
    : { data: [], error: null };
  const authorNames = new Map(
    (authorsResult.data ?? []).map((author) => [author.id, author.full_name ?? "Workspace manager"]),
  );

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-semibold text-[#087f71]">Workspace</p>
        <h1 className="mt-1 text-2xl font-bold text-[#102a43]">Announcements</h1>
        <p className="mt-1 text-sm text-[#627d98]">
          Updates for everyone in your active organisation.
        </p>
      </div>

      {canPublish && <AnnouncementForm emailConfigured={isWorkspaceEmailConfigured()} />}

      {error || authorsResult.error ? (
        <section role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Announcements could not be loaded. An administrator may need to apply the workspace projects and messaging migration.
          <span className="mt-2 block text-xs">{error?.message ?? authorsResult.error?.message}</span>
        </section>
      ) : (announcements ?? []).length === 0 ? (
        <section className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-[#e1e8ef] bg-white px-6 text-center shadow-sm">
          <Megaphone className="text-[#829ab1]" size={25} />
          <p className="mt-3 text-sm text-[#627d98]">No announcements have been published yet.</p>
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-[#e1e8ef] bg-white shadow-sm">
          <ul className="divide-y divide-[#edf1f5]">
            {announcements?.map((announcement) => (
              <li key={announcement.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h2 className="font-bold text-[#102a43]">{announcement.title}</h2>
                  <time className="text-xs text-[#829ab1]">
                    {new Date(announcement.created_at).toLocaleString()}
                  </time>
                </div>
                <p className="mt-1 text-xs text-[#829ab1]">
                  Posted by {authorNames.get(announcement.created_by) ?? "Workspace manager"}
                </p>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#486581]">{announcement.body}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
