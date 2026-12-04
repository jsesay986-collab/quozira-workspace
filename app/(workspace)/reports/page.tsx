import { ClipboardList } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { ReportCard, ReportComposer } from "@/app/(workspace)/reports/report-components";

export const instant = false;

export default async function ReportsPage() {
  const { supabase, user, profile } = await requireUser();
  const [reportsResult, projectAssignmentsResult] = await Promise.all([
    supabase
      .from("workspace_reports")
      .select("id, project_id, reporter_profile_id, recipient_profile_id, title, body, status, created_at")
      .order("updated_at", { ascending: false })
      .limit(100),
    profile.role === "employee"
      ? supabase
          .from("workspace_project_assignments")
          .select("project_id")
          .eq("employee_profile_id", user.id)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const reportIds = (reportsResult.data ?? []).map((report) => report.id);
  const projectIds = [
    ...new Set([
      ...(reportsResult.data ?? [])
        .map((report) => report.project_id)
        .filter((id): id is string => id !== null),
      ...(projectAssignmentsResult.data ?? []).map((assignment) => assignment.project_id),
    ]),
  ];
  const [repliesResult, projectsResult, recipientsResult] = await Promise.all([
    reportIds.length
      ? supabase
          .from("workspace_report_replies")
          .select("id, report_id, sender_profile_id, body, created_at")
          .in("report_id", reportIds)
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    projectIds.length
      ? supabase
          .from("workspace_projects")
          .select("id, title, manager_profile_id")
          .in("id", projectIds)
      : Promise.resolve({ data: [], error: null }),
    profile.role === "manager" || profile.role === "supervisor"
      ? supabase
          .from("profiles")
          .select("id, full_name, role")
          .eq("organization_id", profile.organization_id)
          .eq("is_active", true)
          .eq("role", "administrator")
          .neq("id", user.id)
      : profile.role === "administrator"
        ? supabase
            .from("profiles")
            .select("id, full_name, role")
            .eq("organization_id", profile.organization_id)
            .eq("is_active", true)
            .in("role", ["administrator", "manager", "supervisor"])
            .neq("id", user.id)
            .order("full_name", { ascending: true })
        : Promise.resolve({ data: [], error: null }),
  ]);

  const senderProfileIds = [
    ...new Set([
      ...(reportsResult.data ?? []).flatMap((report) => [
        report.reporter_profile_id,
        report.recipient_profile_id,
      ]),
      ...(repliesResult.data ?? []).map((reply) => reply.sender_profile_id),
      ...(projectsResult.data ?? [])
        .map((project) => project.manager_profile_id)
        .filter((id): id is string => id !== null),
    ]),
  ];
  const profilesResult = senderProfileIds.length
    ? await supabase.from("profiles").select("id, full_name, role").in("id", senderProfileIds)
    : { data: [], error: null };
  const profileById = new Map(
    (profilesResult.data ?? []).map((person) => [person.id, person.full_name ?? "Workspace member"]),
  );
  const projectById = new Map((projectsResult.data ?? []).map((project) => [project.id, project]));
  const repliesByReportId = new Map<
    string,
    { id: string; report_id: string; sender_profile_id: string; body: string; created_at: string }[]
  >();
  for (const id of reportIds) {
    repliesByReportId.set(id, []);
  }
  for (const reply of repliesResult.data ?? []) {
    repliesByReportId.get(reply.report_id)?.push(reply);
  }
  const loadError =
    reportsResult.error?.message ??
    projectAssignmentsResult.error?.message ??
    repliesResult.error?.message ??
    projectsResult.error?.message ??
    recipientsResult.error?.message ??
    profilesResult.error?.message;

  const employeeProjects = (projectsResult.data ?? [])
    .filter((project) => project.manager_profile_id)
    .map((project) => ({ id: project.id, title: project.title }));
  const recipients = (recipientsResult.data ?? []).map((recipient) => ({
    id: recipient.id,
    name: recipient.full_name ?? "Workspace member",
    role: recipient.role,
  }));
  const reports = (reportsResult.data ?? []).map((report) => ({
    ...report,
    reporter_name: profileById.get(report.reporter_profile_id) ?? "Workspace member",
    recipient_name: profileById.get(report.recipient_profile_id) ?? "Workspace member",
    project_name: report.project_id ? projectById.get(report.project_id)?.title ?? null : null,
    replies: (repliesByReportId.get(report.id) ?? []).map((reply) => ({
      ...reply,
      sender_name: profileById.get(reply.sender_profile_id) ?? "Workspace member",
    })),
  }));

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-semibold text-[#087f71]">Management</p>
        <h1 className="mt-1 text-2xl font-bold text-[#102a43]">Reports</h1>
        <p className="mt-1 text-sm text-[#627d98]">
          Private report threads routed through project managers and administrators.
        </p>
      </div>

      <ReportComposer role={profile.role} projects={employeeProjects} recipients={recipients} />

      {loadError ? (
        <section role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Reports could not be loaded. An administrator may need to apply the latest workspace migration.
          <span className="mt-2 block text-xs">{loadError}</span>
        </section>
      ) : reports.length === 0 ? (
        <section className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-[#e1e8ef] bg-white px-6 text-center shadow-sm">
          <ClipboardList className="text-[#829ab1]" size={26} />
          <p className="mt-3 text-sm text-[#627d98]">No reports are available to your account yet.</p>
        </section>
      ) : (
        <section className="grid gap-4">
          {reports.map((report) => (
            <ReportCard
              key={report.id}
              report={report}
              userId={user.id}
              isAdministrator={profile.role === "administrator"}
            />
          ))}
        </section>
      )}
    </div>
  );
}
