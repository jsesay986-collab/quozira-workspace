import { Building2 } from "lucide-react";
import { DepartmentManagement } from "@/app/(workspace)/departments/department-management";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function DepartmentsPage() {
  const { supabase, profile } = await requireRole(["administrator", "manager"]);
  const canManage = profile.role === "administrator";
  const [departmentsResult, teamsResult, employeesResult] = await Promise.all([
    supabase
      .from("departments")
      .select("id, name, description, manager_profile_id")
      .eq("organization_id", profile.organization_id)
      .order("name"),
    supabase
      .from("teams")
      .select("id, department_id, name, supervisor_profile_id")
      .eq("organization_id", profile.organization_id)
      .order("name"),
    supabase
      .from("employees")
      .select("profile_id, job_title, department_id, team_id, supervisor_profile_id")
      .eq("organization_id", profile.organization_id)
      .eq("employment_status", "active")
      .order("created_at", { ascending: false })
      .limit(500),
  ]);
  const profileIds = [
    ...new Set([
      ...(departmentsResult.data ?? [])
        .map((department) => department.manager_profile_id)
        .filter((id): id is string => id !== null),
      ...(teamsResult.data ?? [])
        .map((team) => team.supervisor_profile_id)
        .filter((id): id is string => id !== null),
      ...(employeesResult.data ?? []).flatMap((employee) => [
        employee.profile_id,
        ...(employee.supervisor_profile_id ? [employee.supervisor_profile_id] : []),
      ]),
    ]),
  ];
  const [profilesResult, managersResult] = await Promise.all([
    profileIds.length
      ? supabase.from("profiles").select("id, full_name, role").in("id", profileIds)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("organization_id", profile.organization_id)
      .eq("is_active", true)
      .in("role", ["manager", "supervisor"])
      .order("full_name", { ascending: true }),
  ]);
  const loadError =
    departmentsResult.error?.message ??
    teamsResult.error?.message ??
    employeesResult.error?.message ??
    profilesResult.error?.message ??
    managersResult.error?.message;

  if (loadError) {
    return (
      <section role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        The organisation structure could not be loaded.
        <span className="mt-2 block text-xs">{loadError}</span>
      </section>
    );
  }

  const profileById = new Map((profilesResult.data ?? []).map((person) => [person.id, person]));
  const managers = (managersResult.data ?? []).map((person) => ({
      id: person.id,
      name: person.full_name ?? "Workspace manager",
      role: person.role,
    }));
  const employees = (employeesResult.data ?? []).map((employee) => ({
    ...employee,
    name: profileById.get(employee.profile_id)?.full_name ?? "Workspace employee",
  }));
  const managerNames = Object.fromEntries(
    managersResult.data?.map((manager) => [
      manager.id,
      manager.full_name ?? "Workspace manager",
    ]) ?? [],
  );

  return (
    <div>
      <p className="text-sm font-semibold text-[#087f71]">Management</p>
      <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-[#102a43]">
        <Building2 size={23} /> Departments & Teams
      </h1>
      <p className="mt-1 text-sm text-[#627d98]">
        {canManage
          ? "Manage departments, teams, supervisors, and employee reporting lines."
          : "View the organisation structure. Only administrators can change departments and teams."}
      </p>
      <DepartmentManagement
        departments={departmentsResult.data ?? []}
        teams={teamsResult.data ?? []}
        employees={employees}
        managers={managers}
        managerNames={managerNames}
        canManage={canManage}
      />
    </div>
  );
}
