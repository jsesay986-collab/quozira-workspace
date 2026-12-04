"use client";

import { useActionState } from "react";
import {
  createWorkspaceReport,
  replyToWorkspaceReport,
  updateWorkspaceReportStatus,
} from "@/app/actions/reports";

type ProjectOption = { id: string; title: string };
type RecipientOption = { id: string; name: string; role: string };
type ReportReply = { id: string; sender_profile_id: string; body: string; created_at: string; sender_name: string };
type Report = {
  id: string;
  title: string;
  body: string;
  status: "open" | "in_progress" | "resolved";
  created_at: string;
  reporter_profile_id: string;
  recipient_profile_id: string;
  reporter_name: string;
  recipient_name: string;
  project_name: string | null;
  replies: ReportReply[];
};

export function ReportComposer({
  role,
  projects,
  recipients,
}: {
  role: string;
  projects: ProjectOption[];
  recipients: RecipientOption[];
}) {
  const [state, formAction, pending] = useActionState(createWorkspaceReport, null);
  const isEmployee = role === "employee";
  const hasRecipients = isEmployee ? projects.length > 0 : recipients.length > 0;

  return (
    <section className="mb-5 rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
      <h2 className="font-bold text-[#102a43]">Submit a report</h2>
      <p className="mt-1 text-sm text-[#627d98]">
        {isEmployee
          ? "Choose a project. Your report goes only to that project's assigned manager."
          : role === "administrator"
            ? "Send a private report to a manager or another administrator."
            : "Send a private report to an administrator."}
      </p>
      <form action={formAction} className="mt-5 grid gap-4">
        {isEmployee ? (
          <label className="text-sm font-semibold text-[#334e68]">
            Project and manager
            <select
              name="projectId"
              required
              defaultValue=""
              className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] bg-white px-3 font-normal"
            >
              <option value="" disabled>Select an assigned project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>{project.title}</option>
              ))}
            </select>
          </label>
        ) : (
          <label className="text-sm font-semibold text-[#334e68]">
            Send to
            <select
              name="recipientProfileId"
              required
              defaultValue=""
              className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] bg-white px-3 font-normal"
            >
              <option value="" disabled>Select a recipient</option>
              {recipients.map((recipient) => (
                <option key={recipient.id} value={recipient.id}>
                  {recipient.name} — {recipient.role}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="text-sm font-semibold text-[#334e68]">
          Subject
          <input
            name="title"
            required
            minLength={2}
            maxLength={150}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal"
            placeholder="Report title"
          />
        </label>
        <label className="text-sm font-semibold text-[#334e68]">
          Details
          <textarea
            name="body"
            required
            maxLength={5000}
            rows={4}
            className="mt-1.5 w-full rounded-lg border border-[#d9e2ec] px-3 py-2 font-normal"
            placeholder="Describe the issue or update..."
          />
        </label>
        {state?.error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>
        )}
        {state?.success && (
          <p role="status" className="rounded-lg bg-[#e8f7f4] p-3 text-sm text-[#087f71]">{state.success}</p>
        )}
        <button
          disabled={pending || !hasRecipients}
          className="h-10 w-fit rounded-lg bg-[#087f71] px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Submitting..." : "Submit report"}
        </button>
        {!hasRecipients && (
          <p className="text-sm text-[#9a5d00]">
            {isEmployee
              ? "You need an assigned project with a manager before you can submit a report."
              : "There are no eligible recipients in your organisation yet."}
          </p>
        )}
      </form>
    </section>
  );
}

function ReportReplyForm({ reportId }: { reportId: string }) {
  const [state, formAction, pending] = useActionState(replyToWorkspaceReport, null);

  return (
    <form action={formAction} className="mt-4 grid gap-3 border-t border-[#edf1f5] pt-4">
      <input type="hidden" name="reportId" value={reportId} />
      <label className="text-sm font-semibold text-[#334e68]">
        Reply
        <textarea
          name="body"
          required
          maxLength={5000}
          rows={3}
          className="mt-1 w-full rounded-lg border border-[#d9e2ec] px-3 py-2 font-normal"
          placeholder="Write a reply..."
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
        {pending ? "Sending..." : "Send reply"}
      </button>
    </form>
  );
}

function ReportStatusForm({ report }: { report: Report }) {
  const [state, formAction, pending] = useActionState(updateWorkspaceReportStatus, null);

  return (
    <form action={formAction} className="mt-4 flex flex-wrap items-end gap-3">
      <input type="hidden" name="reportId" value={report.id} />
      <label className="text-xs font-semibold text-[#627d98]">
        Status
        <select
          name="status"
          defaultValue={report.status}
          className="mt-1 block h-9 rounded-lg border border-[#d9e2ec] bg-white px-2 text-sm font-normal text-[#334e68]"
        >
          <option value="open">Open</option>
          <option value="in_progress">In progress</option>
          <option value="resolved">Resolved</option>
        </select>
      </label>
      <button
        disabled={pending}
        className="h-9 rounded-lg border border-[#d9e2ec] px-3 text-sm font-semibold text-[#334e68] disabled:opacity-60"
      >
        {pending ? "Updating..." : "Update status"}
      </button>
      {state?.error && <p role="alert" className="w-full text-sm text-red-700">{state.error}</p>}
      {state?.success && <p role="status" className="w-full text-sm text-[#087f71]">{state.success}</p>}
    </form>
  );
}

export function ReportCard({
  report,
  userId,
  isAdministrator,
}: {
  report: Report;
  userId: string;
  isAdministrator: boolean;
}) {
  const canUpdateStatus = isAdministrator || report.recipient_profile_id === userId;

  return (
    <article className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-[#102a43]">{report.title}</h2>
          <p className="mt-1 text-xs text-[#829ab1]">
            From {report.reporter_name} to {report.recipient_name}
            {report.project_name ? ` · ${report.project_name}` : ""}
          </p>
        </div>
        <span className="rounded-full bg-[#f0f4f7] px-2.5 py-1 text-xs font-semibold capitalize text-[#486581]">
          {report.status.replace("_", " ")}
        </span>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#486581]">{report.body}</p>
      <time className="mt-2 block text-xs text-[#829ab1]">{new Date(report.created_at).toLocaleString()}</time>

      {report.replies.length > 0 && (
        <ol className="mt-4 space-y-3 border-l-2 border-[#d9e2ec] pl-4">
          {report.replies.map((reply) => (
            <li key={reply.id}>
              <p className="text-xs font-semibold text-[#087f71]">
                {reply.sender_profile_id === userId ? "You" : reply.sender_name}
                <time className="ml-2 font-normal text-[#829ab1]">
                  {new Date(reply.created_at).toLocaleString()}
                </time>
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#486581]">{reply.body}</p>
            </li>
          ))}
        </ol>
      )}

      {canUpdateStatus && <ReportStatusForm report={report} />}
      <ReportReplyForm reportId={report.id} />
    </article>
  );
}
