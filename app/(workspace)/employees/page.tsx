import Link from "next/link";
import { UserRoundPlus, Users } from "lucide-react";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function EmployeesPage() {
  const { supabase } = await requireRole(["administrator", "manager", "supervisor"]);
  const { data: employees, error } = await supabase
    .from("employees")
    .select("id, employee_id, profile_id, email, job_title, employment_status, date_joined")
    .order("created_at", { ascending: false });

  const profileIds = (employees ?? []).map((employee) => employee.profile_id);
  const { data: profiles, error: profileError } = profileIds.length
    ? await supabase.from("profiles").select("id, full_name, role").in("id", profileIds)
    : { data: [], error: null };
  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#087f71]">Management</p>
          <h1 className="mt-1 text-2xl font-bold text-[#102a43]">Employees</h1>
          <p className="mt-1 text-sm text-[#627d98]">Workspace accounts in your organisation.</p>
        </div>
        <Link
          href="/settings/users"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#087f71] px-4 text-sm font-semibold text-white hover:bg-[#06695f]"
        >
          <UserRoundPlus size={17} />
          Invite employee
        </Link>
      </div>

      {error || profileError ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Employee records could not be loaded: {error?.message ?? profileError?.message}
        </p>
      ) : (
        <section className="overflow-hidden rounded-xl border border-[#e1e8ef] bg-white shadow-sm">
          {(employees ?? []).length === 0 ? (
            <div className="flex min-h-48 flex-col items-center justify-center px-6 text-center">
              <Users className="text-[#829ab1]" size={28} />
              <h2 className="mt-3 font-semibold text-[#102a43]">No employees added yet</h2>
              <p className="mt-1 text-sm text-[#627d98]">Invite a worker to add the first employee record.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-[#f8fafb] text-xs uppercase tracking-wide text-[#627d98]">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Employee</th>
                    <th className="px-5 py-3 font-semibold">Employee ID</th>
                    <th className="px-5 py-3 font-semibold">Role</th>
                    <th className="px-5 py-3 font-semibold">Job title</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf1f5]">
                  {employees?.map((employee) => {
                    const profile = profileById.get(employee.profile_id);
                    return (
                      <tr key={employee.id}>
                        <td className="px-5 py-4">
                          <p className="font-semibold text-[#102a43]">{profile?.full_name ?? "Name unavailable"}</p>
                          <p className="mt-0.5 text-xs text-[#829ab1]">{employee.email}</p>
                        </td>
                        <td className="px-5 py-4 text-[#486581]">{employee.employee_id}</td>
                        <td className="px-5 py-4 capitalize text-[#486581]">{profile?.role ?? "Unavailable"}</td>
                        <td className="px-5 py-4 text-[#486581]">{employee.job_title || "—"}</td>
                        <td className="px-5 py-4">
                          <span className="rounded-full bg-[#e8f7f4] px-2.5 py-1 text-xs font-semibold capitalize text-[#087f71]">
                            {employee.employment_status}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-[#486581]">{employee.date_joined}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
