import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { MonthlySchedule } from "@/app/(workspace)/schedule/monthly-schedule";
import { ShiftForm } from "@/app/(workspace)/schedule/shift-form";
import { requireUser } from "@/lib/auth";

export const instant = false;

const tawkAgentUrl = "https://dashboard.tawk.to";

export default async function SchedulePage() {
  const { supabase, profile } = await requireUser();
  const canManage = profile.role === "administrator" || profile.role === "manager";
  const [employeeResult, schedulePages] = await Promise.all([
    canManage
      ? supabase
          .from("employees")
          .select("profile_id, email")
          .eq("organization_id", profile.organization_id)
          .eq("employment_status", "active")
      : Promise.resolve({ data: [], error: null }),
    (async () => {
      const allSchedules: Array<{
        id: string;
        employee_profile_id: string;
        title: string;
        starts_at: string;
        ends_at: string;
        notes: string | null;
      }> = [];
      let offset = 0;
      const pageSize = 500;

      while (true) {
        const { data, error } = await supabase
          .from("employee_schedules")
          .select("id, employee_profile_id, title, starts_at, ends_at, notes")
          .order("starts_at", { ascending: true })
          .range(offset, offset + pageSize - 1);
        if (error) return { data: allSchedules, error };

        const page = data ?? [];
        allSchedules.push(...page);
        if (page.length < pageSize) return { data: allSchedules, error: null };
        offset += pageSize;
      }
    })(),
  ]);

  const employeeIds = [
    ...new Set([
      ...(schedulePages.data ?? []).map((shift) => shift.employee_profile_id),
      ...(employeeResult.data ?? []).map((employee) => employee.profile_id),
    ]),
  ];
  const profilesResult = employeeIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", employeeIds)
    : { data: [], error: null };
  const profileById = new Map((profilesResult.data ?? []).map((item) => [item.id, item]));
  const employees = (employeeResult.data ?? []).map((employee) => ({
    profileId: employee.profile_id,
    name: profileById.get(employee.profile_id)?.full_name ?? "Employee",
    email: employee.email,
  }));
  const loadError =
    schedulePages.error?.message ??
    employeeResult.error?.message ??
    profilesResult.error?.message;
  const shifts = (schedulePages.data ?? []).map((shift) => ({
    id: shift.id,
    employeeProfileId: shift.employee_profile_id,
    title: shift.title,
    startsAt: shift.starts_at,
    endsAt: shift.ends_at,
    notes: shift.notes,
    employeeName: profileById.get(shift.employee_profile_id)?.full_name ?? "Employee",
  }));
  const now = new Date();

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#087f71]">Workspace</p>
          <h1 className="mt-1 text-2xl font-bold text-[#102a43]">
            {canManage ? "Employee schedules" : "My schedule"}
          </h1>
          <p className="mt-1 text-sm text-[#627d98]">
            {canManage
              ? "Plan shifts by month, day, and local start/end time."
              : "Your shifts and assigned hours, shown in your local time."}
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

      {canManage && (
        <div className="mb-5 rounded-xl border border-[#bfe6df] bg-[#edfaf7] p-4 text-sm leading-6 text-[#315e58]">
          Shifts use your local time zone. Changes appear in the employee schedule automatically while they are online,
          or when they return to the workspace.
        </div>
      )}

      {!canManage && (
        <div className="mb-5 rounded-xl border border-[#bfe6df] bg-[#edfaf7] p-4 text-sm leading-6 text-[#315e58]">
          Tawk.to opens in a separate tab. Your administrator must invite you as an agent in Tawk.to before you can view chats or reply.
        </div>
      )}

      {canManage && <ShiftForm employees={employees} />}

      {loadError ? (
        <section role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          The schedule could not be loaded. An administrator may need to apply the employee schedule migration in Supabase.
          <span className="mt-2 block text-xs">{loadError}</span>
        </section>
      ) : (
        <MonthlySchedule
          shifts={shifts}
          employees={employees}
          canManage={canManage}
          initialMonth={now.toISOString().slice(0, 7)}
          initialSelectedDate={now.toISOString().slice(0, 10)}
        />
      )}
    </div>
  );
}
