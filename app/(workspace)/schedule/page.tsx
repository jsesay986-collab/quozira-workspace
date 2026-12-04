import Link from "next/link";
import { CalendarDays, ExternalLink } from "lucide-react";
import { ShiftForm } from "@/app/(workspace)/schedule/shift-form";
import { requireUser } from "@/lib/auth";

export const instant = false;

const tawkAgentUrl = "https://dashboard.tawk.to";

export default async function SchedulePage() {
  const { supabase, user, profile } = await requireUser();
  const canManage = profile.role === "administrator" || profile.role === "manager";

  const [scheduleResult, employeeResult] = await Promise.all([
    supabase
      .from("employee_schedules")
      .select("id, employee_profile_id, title, starts_at, ends_at, notes")
      .order("starts_at", { ascending: true })
      .gte("ends_at", new Date().toISOString()),
    canManage
      ? supabase
          .from("employees")
          .select("profile_id, email")
          .eq("organization_id", profile.organization_id)
          .eq("employment_status", "active")
      : Promise.resolve({ data: [], error: null }),
  ]);
  const employeeIds = [
    ...new Set([
      ...(scheduleResult.data ?? []).map((shift) => shift.employee_profile_id),
      ...(employeeResult.data ?? []).map((employee) => employee.profile_id),
    ]),
  ];
  const { data: profiles, error: profilesError } = employeeIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", employeeIds)
    : { data: [], error: null };
  const employeeEmails = new Map(
    (employeeResult.data ?? []).map((employee) => [employee.profile_id, employee.email]),
  );
  const profileById = new Map((profiles ?? []).map((item) => [item.id, item]));
  const employees = (employeeResult.data ?? []).map((employee) => ({
    profileId: employee.profile_id,
    name: profileById.get(employee.profile_id)?.full_name ?? "Employee",
    email: employee.email,
  }));
  const loadError =
    scheduleResult.error?.message ??
    employeeResult.error?.message ??
    profilesError?.message;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#087f71]">Workspace</p>
          <h1 className="mt-1 text-2xl font-bold text-[#102a43]">
            {profile.role === "employee" ? "My schedule" : "Employee schedules"}
          </h1>
          <p className="mt-1 text-sm text-[#627d98]">
            {profile.role === "employee"
              ? "Your upcoming assigned shifts."
              : "Upcoming shifts assigned to employees in your organisation."}
          </p>
        </div>
        <Link
          href={tawkAgentUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#d9e2ec] bg-white px-4 text-sm font-semibold text-[#087f71] hover:bg-[#f8fafb]"
        >
          Open Tawk.to
          <ExternalLink size={16} />
        </Link>
      </div>

      <div className="mb-5 rounded-xl border border-[#bfe6df] bg-[#edfaf7] p-4 text-sm leading-6 text-[#315e58]">
        Tawk.to opens in a separate tab. Each employee must also be invited as an agent in your Tawk.to account
        before they can view chats or reply to customers.
      </div>

      {canManage && employeeResult.data && (
        <ShiftForm employees={employees} />
      )}

      {loadError ? (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          The schedule is not ready yet. An administrator must apply the employee schedule migration in Supabase.
          <span className="mt-2 block text-xs">{loadError}</span>
        </section>
      ) : (scheduleResult.data ?? []).length === 0 ? (
        <section className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-[#e1e8ef] bg-white px-6 text-center shadow-sm">
          <CalendarDays className="text-[#829ab1]" size={28} />
          <h2 className="mt-3 font-semibold text-[#102a43]">
            {profile.role === "employee" ? "No shifts assigned yet" : "No upcoming shifts"}
          </h2>
          <p className="mt-1 max-w-md text-sm text-[#627d98]">
            {profile.role === "employee"
              ? "Your manager will add your shifts here. You will only be able to see your own schedule."
              : "Add a shift above to assign work hours to an employee."}
          </p>
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-[#e1e8ef] bg-white shadow-sm">
          <ul className="divide-y divide-[#edf1f5]">
            {scheduleResult.data?.map((shift) => (
              <li key={shift.id} className="flex flex-wrap items-start justify-between gap-3 p-5">
                <div>
                  <h2 className="font-semibold text-[#102a43]">{shift.title}</h2>
                  {canManage && (
                    <p className="mt-1 text-sm text-[#627d98]">
                      {profileById.get(shift.employee_profile_id)?.full_name ?? "Employee"}{" "}
                      {employeeEmails.has(shift.employee_profile_id)
                        ? `· ${employeeEmails.get(shift.employee_profile_id)}`
                        : ""}
                    </p>
                  )}
                  {shift.notes && <p className="mt-2 text-sm text-[#627d98]">{shift.notes}</p>}
                </div>
                <p className="text-sm font-medium text-[#486581]">
                  {new Date(shift.starts_at).toLocaleString()} – {new Date(shift.ends_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {profile.role === "employee" && user.email && (
        <p className="mt-4 text-xs text-[#829ab1]">Signed in as {user.email}</p>
      )}
    </div>
  );
}
