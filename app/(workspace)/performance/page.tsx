import { Activity } from "lucide-react";
import { PerformancePresence } from "@/app/(workspace)/performance/performance-presence";
import { requireRole } from "@/lib/auth";

export const instant = false;

export default async function PerformancePage() {
  const { supabase, profile } = await requireRole(["administrator", "manager", "supervisor"]);
  const [profilesResult, projectsResult, assignmentsResult, presenceResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("organization_id", profile.organization_id)
      .eq("is_active", true)
      .order("full_name", { ascending: true })
      .limit(500),
    supabase
      .from("workspace_projects")
      .select("id, manager_profile_id, status")
      .eq("organization_id", profile.organization_id)
      .limit(1000),
    supabase
      .from("workspace_project_assignments")
      .select("project_id, employee_profile_id")
      .eq("organization_id", profile.organization_id)
      .limit(5000),
    supabase
      .from("workspace_presence")
      .select("profile_id, last_seen_at")
      .eq("organization_id", profile.organization_id),
  ]);
  const loadError =
    profilesResult.error?.message ??
    projectsResult.error?.message ??
    assignmentsResult.error?.message ??
    presenceResult.error?.message;

  if (loadError) {
    return (
      <section role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        Performance and presence data could not be loaded. An administrator may need to apply the latest workspace migration.
        <span className="mt-2 block text-xs">{loadError}</span>
      </section>
    );
  }

  const projectById = new Map((projectsResult.data ?? []).map((project) => [project.id, project]));
  const presenceByProfile = new Map(
    (presenceResult.data ?? []).map((presence) => [presence.profile_id, presence.last_seen_at]),
  );
  const projectCounts = new Map<string, { active: number; onHold: number; completed: number }>();
  const addProjectCount = (profileId: string, status: string) => {
    const counts = projectCounts.get(profileId) ?? { active: 0, onHold: 0, completed: 0 };
    if (status === "completed") counts.completed += 1;
    else if (status === "on_hold") counts.onHold += 1;
    else if (status === "active") counts.active += 1;
    projectCounts.set(profileId, counts);
  };
  for (const project of projectsResult.data ?? []) {
    if (project.manager_profile_id) {
      addProjectCount(project.manager_profile_id, project.status);
    }
  }
  for (const assignment of assignmentsResult.data ?? []) {
    const project = projectById.get(assignment.project_id);
    if (project) addProjectCount(assignment.employee_profile_id, project.status);
  }

  const members = (profilesResult.data ?? []).map((person) => {
    const counts = projectCounts.get(person.id) ?? { active: 0, onHold: 0, completed: 0 };

    return {
      id: person.id,
      name: person.full_name ?? "Workspace member",
      role: person.role,
      activeProjects: counts.active,
      onHoldProjects: counts.onHold,
      completedProjects: counts.completed,
      lastSeenAt: presenceByProfile.get(person.id) ?? null,
    };
  });

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-semibold text-[#087f71]">Management</p>
        <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-[#102a43]">
          <Activity size={23} /> Performance
        </h1>
        <p className="mt-1 text-sm text-[#627d98]">
          Live workspace presence and project totals from verified records.
        </p>
      </div>
      <PerformancePresence members={members} />
    </div>
  );
}
