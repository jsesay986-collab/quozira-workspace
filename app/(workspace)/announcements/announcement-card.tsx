"use client";

import { useActionState } from "react";
import { deleteWorkspaceAnnouncement, updateWorkspaceAnnouncement } from "@/app/actions/announcements";

type Announcement = {
  id: string;
  title: string;
  body: string;
};

function EditAnnouncementForm({ announcement }: { announcement: Announcement }) {
  const [state, formAction, pending] = useActionState(updateWorkspaceAnnouncement, null);

  return (
    <details className="mt-4 border-t border-[#edf1f5] pt-3">
      <summary className="cursor-pointer text-sm font-semibold text-[#087f71]">Edit announcement</summary>
      <form action={formAction} className="mt-3 grid gap-3">
        <input type="hidden" name="announcementId" value={announcement.id} />
        <label className="text-sm font-semibold text-[#334e68]">
          Title
          <input
            name="title"
            required
            minLength={2}
            maxLength={150}
            defaultValue={announcement.title}
            className="mt-1 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal"
          />
        </label>
        <label className="text-sm font-semibold text-[#334e68]">
          Message
          <textarea
            name="body"
            required
            maxLength={5000}
            rows={4}
            defaultValue={announcement.body}
            className="mt-1 w-full rounded-lg border border-[#d9e2ec] px-3 py-2 font-normal"
          />
        </label>
        {state?.error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>
        )}
        {state?.success && (
          <p role="status" className="rounded-lg bg-[#e8f7f4] p-3 text-sm text-[#087f71]">{state.success}</p>
        )}
        <button
          disabled={pending}
          className="h-9 w-fit rounded-lg bg-[#087f71] px-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Saving..." : "Save announcement"}
        </button>
      </form>
    </details>
  );
}

export function AnnouncementCard({
  announcement,
  author,
  canManage,
}: {
  announcement: Announcement & { created_at: string };
  author: string;
  canManage: boolean;
}) {
  return (
    <li className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="font-bold text-[#102a43]">{announcement.title}</h2>
        <time className="text-xs text-[#829ab1]">
          {new Date(announcement.created_at).toLocaleString()}
        </time>
      </div>
      <p className="mt-1 text-xs text-[#829ab1]">Posted by {author}</p>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#486581]">{announcement.body}</p>
      {canManage && (
        <>
          <EditAnnouncementForm announcement={announcement} />
          <form
            action={deleteWorkspaceAnnouncement}
            onSubmit={(event) => {
              if (!window.confirm(`Permanently remove "${announcement.title}"?`)) {
                event.preventDefault();
              }
            }}
            className="mt-3"
          >
            <input type="hidden" name="announcementId" value={announcement.id} />
            <button className="text-sm font-semibold text-red-700 hover:underline">Delete announcement</button>
          </form>
        </>
      )}
    </li>
  );
}
