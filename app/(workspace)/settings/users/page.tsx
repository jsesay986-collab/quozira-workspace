import { UserRoundCog } from "lucide-react";
import { InviteEmployeeForm } from "@/app/(workspace)/settings/users/invite-form";
import { AccessToggle } from "@/app/(workspace)/settings/users/access-toggle";
import { ChatAgentToggle } from "@/app/(workspace)/settings/users/chat-agent-toggle";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createChatAdminClient } from "@/lib/supabase/chat-admin";

export const instant = false;

function getRoleLabel(role: string) {
  switch (role) {
    case "administrator":
      return "Admin";
    case "manager":
      return "Manager";
    case "supervisor":
      return "Manager (Supervisor)";
    case "employee":
      return "Agent";
    default:
      return role;
  }
}

export default async function UserManagementPage() {
  const { supabase, profile } = await requireRole(["administrator"]);
  const [profileResult, employeeResult, invitationResult, chatAgentResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, role, is_active, created_at")
      .eq("organization_id", profile.organization_id)
      .order("created_at", { ascending: false }),
    supabase.from("employees").select("profile_id, email, employee_id"),
    supabase
      .from("invitations")
      .select("email, role, status, expires_at")
      .order("created_at", { ascending: false }),
    createChatAdminClient()
      .from("chat_agents")
      .select("user_id, is_active"),
  ]);
  let authUsers: Array<{
    id: string;
    email?: string;
    email_confirmed_at?: string;
    last_sign_in_at?: string;
  }> = [];
  let authUsersError: string | null = null;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const { data, error } = await createAdminClient().auth.admin.listUsers({ page: 1, perPage: 1000 });
    authUsers = data?.users ?? [];
    authUsersError = error?.message ?? null;
  }
  const loadError =
    profileResult.error?.message ??
    employeeResult.error?.message ??
    invitationResult.error?.message ??
    chatAgentResult.error?.message ??
    authUsersError;

  const employeesByProfile = new Map(
    (employeeResult.data ?? []).map((employee) => [employee.profile_id, employee]),
  );
  const profiles = profileResult.data ?? [];
  const invitations = invitationResult.data ?? [];
  const authUsersById = new Map(authUsers.map((authUser) => [authUser.id, authUser]));
  const activeChatAgents = new Set(
    (chatAgentResult.data ?? []).filter((agent) => agent.is_active).map((agent) => agent.user_id),
  );

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-semibold text-[#087f71]">Settings</p>
        <h1 className="mt-1 text-2xl font-bold text-[#102a43]">User management</h1>
        <p className="mt-1 text-sm text-[#627d98]">Invite people and assign their workspace role.</p>
      </div>

      <InviteEmployeeForm enabled={Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)} />

      {loadError ? (
        <p role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          User records could not be loaded: {loadError}
        </p>
      ) : (
        <>
          <section className="mt-5 overflow-hidden rounded-xl border border-[#e1e8ef] bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-[#edf1f5] px-5 py-4">
              <UserRoundCog className="text-[#087f71]" size={19} />
              <h2 className="font-bold text-[#102a43]">Workspace accounts</h2>
            </div>
            {profiles.length === 0 ? (
              <p className="p-5 text-sm text-[#627d98]">No account profiles were found for this organisation.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] text-left text-sm">
                  <thead className="bg-[#f8fafb] text-xs uppercase tracking-wide text-[#627d98]">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Name</th>
                      <th className="px-5 py-3 font-semibold">Email</th>
                      <th className="px-5 py-3 font-semibold">Employee ID</th>
                      <th className="px-5 py-3 font-semibold">Role</th>
                      <th className="px-5 py-3 font-semibold">Invitation</th>
                      <th className="px-5 py-3 font-semibold">Last sign-in</th>
                      <th className="px-5 py-3 font-semibold">Access</th>
                      <th className="px-5 py-3 font-semibold">Live chat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf1f5]">
                    {profiles.map((account) => {
                      const employee = employeesByProfile.get(account.id);
                      const authUser = authUsersById.get(account.id);
                      return (
                        <tr key={account.id}>
                          <td className="px-5 py-4 font-semibold text-[#102a43]">
                            {account.full_name ?? "Name unavailable"}
                          </td>
                          <td className="px-5 py-4 text-[#486581]">{employee?.email ?? "—"}</td>
                          <td className="px-5 py-4 text-[#486581]">{employee?.employee_id ?? "—"}</td>
                          <td className="px-5 py-4 capitalize text-[#486581]">
                            {getRoleLabel(account.role)}
                          </td>
                          <td className="px-5 py-4 text-[#486581]">
                            {!authUser?.email_confirmed_at
                              ? "Email not confirmed"
                              : "Email confirmed"}
                          </td>
                          <td className="px-5 py-4 text-[#486581]">
                            {authUser?.last_sign_in_at
                              ? new Date(authUser.last_sign_in_at).toLocaleString()
                              : "No sign-in yet"}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex flex-col items-start gap-2">
                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                  account.is_active
                                    ? "bg-[#e8f7f4] text-[#087f71]"
                                    : "bg-[#fff4e5] text-[#9a5d00]"
                                }`}
                              >
                                {account.is_active ? "Access active" : "Awaiting activation"}
                              </span>
                              {process.env.SUPABASE_SERVICE_ROLE_KEY && (
                                <AccessToggle
                                  profileId={account.id}
                                  active={account.is_active}
                                  disabled={account.id === profile.id}
                                />
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex flex-col items-start gap-2">
                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                  activeChatAgents.has(account.id)
                                    ? "bg-[#edf4ff] text-[#3366cc]"
                                    : "bg-[#f0f4f8] text-[#627d98]"
                                }`}
                              >
                                {activeChatAgents.has(account.id) ? "Chat agent" : "Not an agent"}
                              </span>
                              {process.env.SUPABASE_SERVICE_ROLE_KEY && (
                                <ChatAgentToggle
                                  profileId={account.id}
                                  isAgent={activeChatAgents.has(account.id)}
                                  disabled={!account.is_active}
                                />
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="mt-5 overflow-hidden rounded-xl border border-[#e1e8ef] bg-white shadow-sm">
            <div className="border-b border-[#edf1f5] px-5 py-4">
              <h2 className="font-bold text-[#102a43]">Invitations</h2>
            </div>
            {invitations.length === 0 ? (
              <p className="p-5 text-sm text-[#627d98]">No invitations have been sent yet.</p>
            ) : (
              <ul className="divide-y divide-[#edf1f5]">
                {invitations.map((invitation) => (
                  <li
                    key={`${invitation.email}-${invitation.expires_at}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-[#102a43]">{invitation.email}</p>
                      <p className="mt-0.5 capitalize text-[#829ab1]">
                        {getRoleLabel(invitation.role)}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#edf4ff] px-2.5 py-1 text-xs font-semibold capitalize text-[#3366cc]">
                      {invitation.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
