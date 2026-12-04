import { MessageSquareText } from "lucide-react";
import { markWorkspaceMessageRead } from "@/app/actions/messages";
import { MessageForm } from "@/app/(workspace)/messages/message-form";
import { ReplyForm } from "@/app/(workspace)/messages/reply-form";
import { requireUser } from "@/lib/auth";
import { isWorkspaceEmailConfigured } from "@/lib/email";

export const instant = false;

export default async function MessagesPage() {
  const { supabase, user, profile } = await requireUser();
  const canEmail = ["administrator", "manager", "supervisor"].includes(profile.role);
  const messagesResult = await supabase
    .from("workspace_messages")
    .select("id, sender_profile_id, recipient_profile_id, subject, body, created_at, read_at, reply_to")
    .order("created_at", { ascending: false })
    .limit(100);

  let allowedRecipientIds: string[] | null = null;
  let recipientLookupError: string | null = null;
  if (profile.role === "employee") {
    const assignments = await supabase
      .from("workspace_project_assignments")
      .select("project_id")
      .eq("employee_profile_id", user.id);
    if (assignments.error) {
      recipientLookupError = assignments.error.message;
      allowedRecipientIds = [];
    } else {
      const projectIds = [...new Set((assignments.data ?? []).map((assignment) => assignment.project_id))];
      const projects = projectIds.length
        ? await supabase
            .from("workspace_projects")
            .select("manager_profile_id")
            .in("id", projectIds)
        : { data: [], error: null };
      if (projects.error) {
        recipientLookupError = projects.error.message;
        allowedRecipientIds = [];
      } else {
        allowedRecipientIds = [
          ...new Set(
            (projects.data ?? [])
              .map((project) => project.manager_profile_id)
              .filter((id): id is string => id !== null),
          ),
        ];
      }
    }
  } else if (profile.role === "manager" || profile.role === "supervisor") {
    const projects = await supabase
      .from("workspace_projects")
      .select("id")
      .eq("manager_profile_id", user.id);
    if (projects.error) {
      recipientLookupError = projects.error.message;
      allowedRecipientIds = [];
    } else {
      const projectIds = (projects.data ?? []).map((project) => project.id);
      const assignments = projectIds.length
        ? await supabase
            .from("workspace_project_assignments")
            .select("employee_profile_id")
            .in("project_id", projectIds)
        : { data: [], error: null };
      const administrators = await supabase
        .from("profiles")
        .select("id")
        .eq("organization_id", profile.organization_id)
        .eq("is_active", true)
        .eq("role", "administrator")
        .neq("id", user.id);
      if (assignments.error || administrators.error) {
        recipientLookupError = assignments.error?.message ?? administrators.error?.message ?? null;
        allowedRecipientIds = [];
      } else {
        allowedRecipientIds = [
          ...new Set([
            ...(assignments.data ?? []).map((assignment) => assignment.employee_profile_id),
            ...(administrators.data ?? []).map((administrator) => administrator.id),
          ]),
        ];
      }
    }
  }

  let recipientsQuery = supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("organization_id", profile.organization_id)
    .eq("is_active", true)
    .neq("id", user.id)
    .order("full_name", { ascending: true });
  if (allowedRecipientIds !== null) {
    recipientsQuery = recipientsQuery.in("id", allowedRecipientIds);
  }
  const [recipientsResult, employeeResult] = await Promise.all([
    recipientsQuery,
    canEmail
      ? supabase
          .from("employees")
          .select("profile_id")
          .eq("organization_id", profile.organization_id)
          .eq("employment_status", "active")
      : Promise.resolve({ data: [], error: null }),
  ]);

  const profileIds = [
    ...new Set([
      ...(messagesResult.data ?? []).flatMap((message) => [
        message.sender_profile_id,
        message.recipient_profile_id,
      ]),
      ...(recipientsResult.data ?? []).map((recipient) => recipient.id),
    ]),
  ];
  const profilesResult = profileIds.length
    ? await supabase.from("profiles").select("id, full_name, role").in("id", profileIds)
    : { data: [], error: null };
  const profileById = new Map((profilesResult.data ?? []).map((person) => [person.id, person]));
  const employeeIds = new Set((employeeResult.data ?? []).map((employee) => employee.profile_id));
  const loadError =
    messagesResult.error?.message ??
    recipientLookupError ??
    recipientsResult.error?.message ??
    employeeResult.error?.message ??
    profilesResult.error?.message;

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-semibold text-[#087f71]">Workspace</p>
        <h1 className="mt-1 text-2xl font-bold text-[#102a43]">Private messages</h1>
        <p className="mt-1 text-sm text-[#627d98]">
          Send a private note to a coworker. Employees can message managers and supervisors.
        </p>
      </div>

      {loadError ? (
        <section role="alert" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Messages could not be loaded. An administrator must ensure the workspace migrations 202612040002, 202612040003, and 202612040004 are applied once, in order.
          <span className="mt-2 block text-xs">{loadError}</span>
        </section>
      ) : (
        <>
          <div className="mb-5">
            <MessageForm
              recipients={(recipientsResult.data ?? []).map((recipient) => ({
                id: recipient.id,
                name: recipient.full_name ?? "Workspace member",
                role: recipient.role,
              }))}
              canEmail={canEmail}
              emailConfigured={isWorkspaceEmailConfigured()}
            />
          </div>

          <section className="overflow-hidden rounded-xl border border-[#e1e8ef] bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-[#edf1f5] px-5 py-4">
              <MessageSquareText className="text-[#087f71]" size={18} />
              <h2 className="font-bold text-[#102a43]">Recent messages</h2>
            </div>
            {(messagesResult.data ?? []).length === 0 ? (
              <p className="p-5 text-sm text-[#627d98]">Your private messages will appear here.</p>
            ) : (
              <ul className="divide-y divide-[#edf1f5]">
                {messagesResult.data?.map((message) => {
                  const isRecipient = message.recipient_profile_id === user.id;
                  const sender = profileById.get(message.sender_profile_id);
                  const recipient = profileById.get(message.recipient_profile_id);
                  return (
                    <li
                      key={message.id}
                      className={`p-5 ${isRecipient && !message.read_at ? "bg-[#f0fbf8]" : ""}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-[#087f71]">
                            {isRecipient ? `From ${sender?.full_name ?? "Workspace member"}` : `To ${recipient?.full_name ?? "Workspace member"}`}
                          </p>
                          <h3 className="mt-1 font-semibold text-[#102a43]">{message.subject}</h3>
                        </div>
                        <time className="text-xs text-[#829ab1]">
                          {new Date(message.created_at).toLocaleString()}
                        </time>
                      </div>
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#486581]">{message.body}</p>
                      {message.reply_to && (
                        <p className="mt-2 text-xs text-[#829ab1]">Reply in an existing conversation</p>
                      )}
                      {isRecipient && !message.read_at && (
                        <form action={markWorkspaceMessageRead} className="mt-3">
                          <input type="hidden" name="messageId" value={message.id} />
                          <button className="text-sm font-semibold text-[#087f71] hover:underline">
                            Mark as read
                          </button>
                        </form>
                      )}
                      <ReplyForm
                        recipientProfileId={isRecipient ? message.sender_profile_id : message.recipient_profile_id}
                        replyTo={message.id}
                        subject={message.subject}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      {canEmail && !isWorkspaceEmailConfigured() && (
        <p className="mt-4 text-xs text-[#829ab1]">
          Work email delivery is optional and needs the server-only Resend settings.
        </p>
      )}
      {employeeIds.size === 0 && canEmail && (
        <p className="mt-2 text-xs text-[#829ab1]">No active employee accounts are available yet.</p>
      )}
    </div>
  );
}
