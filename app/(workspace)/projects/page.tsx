import { FolderKanban } from "lucide-react";
import { ProjectCard } from "@/app/(workspace)/projects/project-card";
import { ProjectForm } from "@/app/(workspace)/projects/project-form";
import { requireUser } from "@/lib/auth";

export const instant = false;

export default async function ProjectsPage() {
  const { supabase, profile } = await requireUser();
  const canManage = profile.role === "administrator" || profile.role === "manager";
  const canViewAll = ["administrator", "manager", "supervisor"].includes(profile.role);

  const [projectsResult, assignmentsResult, employeesResult, managersResult] = await Promise.all([
    supabase
      .from("workspace_projects")
      .select("id, title, description, due_date, status, manager_profile_id, created_at")
      .order("created_at", { ascending: false }),
    supabase.from("workspace_project_assignments").select("project_id, employee_profile_id"),
    canViewAll
      ? supabase
          .from("employees")
          .select("profile_id")
          .eq("organization_id", profile.organization_id)
          .eq("employment_status", "active")
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("organization_id", profile.organization_id)
      .eq("is_active", true)
      .in("role", ["manager", "supervisor"])
      .order("full_name", { ascending: true }),
  ]);

  const assignedProfileIds = [
    ...new Set((assignmentsResult.data ?? []).map((assignment) => assignment.employee_profile_id)),
  ];
  const employeeProfileIds = [
    ...new Set((employeesResult.data ?? []).map((employee) => employee.profile_id)),
  ];
  const managerProfileIds = [
    ...new Set(
      (projectsResult.data ?? [])
        .map((project) => project.manager_profile_id)
        .filter((id): id is string => id !== null),
    ),
  ];
  const profileIds = [...new Set([...assignedProfileIds, ...employeeProfileIds, ...managerProfileIds])];
  const profilesResult = profileIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", profileIds)
    : { data: [], error: null };
  const profileNames = new Map(
    (profilesResult.data ?? []).map((person) => [person.id, person.full_name ?? "Employee"]),
  );
  const loadError =
    projectsResult.error?.message ??
    assignmentsResult.error?.message ??
    employeesResult.error?.message ??
    managersResult.error?.message ??
    profilesResult.error?.message;
  const managers = (managersResult.data ?? []).map((manager) => ({
    profileId: manager.id,
    name: manager.full_name ?? "Workspace manager",
    role: manager.role,
  }));
  const managerNames = new Map(managers.map((manager) => [manager.profileId, manager.name]));

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-semibold text-[#087f71]">Workspace</p>
        <h1 className="mt-1 text-2xl font-bold text-[#102a43]">
          {canViewAll ? "Projects" : "My projects"}
        </h1>
        <p className="mt-1 text-sm text-[#627d98]">
          {canViewAll
            ? "Create projects and assign them to active employees."
            : "Only projects assigned to your account appear here."}
        </p>
      </div>

      {canManage && (
        <ProjectForm
          employees={employeeProfileIds.map((id) => ({
            profileId: id,
            name: profileNames.get(id) ?? "Employee",
          }))}
          managers={managers}
        />
      )}

      {loadError ? (
        <section role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Projects could not be loaded. An administrator must ensure workspace migrations 202612040002 through 202612040004 are applied once, in order.
          <span className="mt-2 block text-xs">{loadError}</span>
        </section>
      ) : (projectsResult.data ?? []).length === 0 ? (
        <section className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-[#e1e8ef] bg-white px-6 text-center shadow-sm">
          <FolderKanban className="text-[#829ab1]" size={28} />
          <h2 className="mt-3 font-semibold text-[#102a43]">No projects yet</h2>
          <p className="mt-1 max-w-md text-sm text-[#627d98]">
            {canManage
              ? "Create a project and assign it to an active employee."
              : "Your manager will assign your projects here."}
          </p>
        </section>
      ) : (
        <section className="grid gap-4 md:grid-cols-2">
          {projectsResult.data?.map((project) => {
            const assignedProfileIds = (assignmentsResult.data ?? [])
              .filter((assignment) => assignment.project_id === project.id)
              .map((assignment) => assignment.employee_profile_id);
            return canManage ? (
              <ProjectCard
                key={project.id}
                project={project}
                employees={employeeProfileIds.map((id) => ({
                  profileId: id,
                  name: profileNames.get(id) ?? "Employee",
                }))}
                managers={managers}
                assignedProfileIds={assignedProfileIds}
              />
            ) : (
              <article key={project.id} className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-bold text-[#102a43]">{project.title}</h2>
                  <span className="rounded-full bg-[#e8f7f4] px-2.5 py-1 text-xs font-semibold capitalize text-[#087f71]">
                    {project.status.replace("_", " ")}
                  </span>
                </div>
                {project.description && (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#486581]">{project.description}</p>
                )}
                <p className="mt-3 text-sm text-[#627d98]">
                  Project manager: {managerNames.get(project.manager_profile_id ?? "") ?? "Not assigned yet"}
                </p>
                <p className="mt-4 text-xs text-[#829ab1]">
                  {project.due_date ? `Due ${new Date(`${project.due_date}T00:00:00`).toLocaleDateString()}` : "No due date"}
                </p>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
