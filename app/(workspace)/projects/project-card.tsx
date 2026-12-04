"use client";

import { useActionState } from "react";
import { deleteWorkspaceProject, updateWorkspaceProject } from "@/app/actions/projects";

type EmployeeOption = { profileId: string; name: string };
type ManagerOption = { profileId: string; name: string; role: string };
type Project = {
  id: string;
  title: string;
  description: string;
  due_date: string | null;
  status: "active" | "on_hold" | "completed";
  manager_profile_id: string | null;
};

function EditProjectForm({
  project,
  employees,
  managers,
  assignedProfileIds,
}: {
  project: Project;
  employees: EmployeeOption[];
  managers: ManagerOption[];
  assignedProfileIds: string[];
}) {
  const [state, formAction, pending] = useActionState(updateWorkspaceProject, null);

  return (
    <details className="mt-4 border-t border-[#edf1f5] pt-3">
      <summary className="cursor-pointer text-sm font-semibold text-[#087f71]">Edit project</summary>
      <form action={formAction} className="mt-3 grid gap-3">
        <input type="hidden" name="projectId" value={project.id} />
        <label className="text-sm font-semibold text-[#334e68]">
          Project name
          <input
            name="title"
            required
            minLength={2}
            maxLength={120}
            defaultValue={project.title}
            className="mt-1 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal"
          />
        </label>
        <label className="text-sm font-semibold text-[#334e68]">
          Description
          <textarea
            name="description"
            maxLength={2000}
            rows={3}
            defaultValue={project.description}
            className="mt-1 w-full rounded-lg border border-[#d9e2ec] px-3 py-2 font-normal"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold text-[#334e68]">
            Due date
            <input
              name="dueDate"
              type="date"
              defaultValue={project.due_date ?? ""}
              className="mt-1 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal"
            />
          </label>
          <label className="text-sm font-semibold text-[#334e68]">
            Status
            <select
              name="status"
              defaultValue={project.status}
              className="mt-1 h-10 w-full rounded-lg border border-[#d9e2ec] bg-white px-3 font-normal"
            >
              <option value="active">Active</option>
              <option value="on_hold">On hold</option>
              <option value="completed">Completed</option>
            </select>
          </label>
        </div>
        <fieldset className="text-sm font-semibold text-[#334e68]">
          <legend>Assigned employees</legend>
          <div className="mt-1 max-h-36 overflow-y-auto rounded-lg border border-[#d9e2ec] p-2">
            {employees.map((employee) => (
              <label
                key={employee.profileId}
                className="flex items-center gap-2 rounded px-2 py-1.5 font-normal hover:bg-[#f8fafb]"
              >
                <input
                  type="checkbox"
                  name="assigneeProfileIds"
                  value={employee.profileId}
                  defaultChecked={assignedProfileIds.includes(employee.profileId)}
                  className="accent-[#087f71]"
                />
                {employee.name}
              </label>
            ))}
            {employees.length === 0 && (
              <p className="px-2 py-1 text-xs font-normal text-[#829ab1]">No active employees are available.</p>
            )}
          </div>
          <p className="mt-1 text-xs font-normal text-[#829ab1]">
            Uncheck everyone to remove all assignments.
          </p>
        </fieldset>
        <label className="text-sm font-semibold text-[#334e68]">
          Project manager
          <select
            name="managerProfileId"
            required
            defaultValue={project.manager_profile_id ?? ""}
            className="mt-1 h-10 w-full rounded-lg border border-[#d9e2ec] bg-white px-3 font-normal"
          >
            <option value="" disabled>Select a manager</option>
            {managers.map((manager) => (
              <option key={manager.profileId} value={manager.profileId}>
                {manager.name} — {manager.role}
              </option>
            ))}
          </select>
        </label>
        {state?.error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>
        )}
        {state?.success && (
          <p role="status" className="rounded-lg bg-[#e8f7f4] p-3 text-sm text-[#087f71]">{state.success}</p>
        )}
        <button
          disabled={pending}
          className="h-10 w-fit rounded-lg bg-[#087f71] px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Saving..." : "Save changes"}
        </button>
      </form>
    </details>
  );
}

export function ProjectCard({
  project,
  employees,
  managers,
  assignedProfileIds,
}: {
  project: Project;
  employees: EmployeeOption[];
  managers: ManagerOption[];
  assignedProfileIds: string[];
}) {
  const dateLabel = project.due_date
    ? `Due ${new Date(`${project.due_date}T00:00:00`).toLocaleDateString()}`
    : "No due date";

  return (
    <article className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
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
        Manager: {managers.find((manager) => manager.profileId === project.manager_profile_id)?.name ?? "Not assigned"}
      </p>
      <p className="mt-2 text-sm text-[#627d98]">
        Assigned to: {assignedProfileIds.length
          ? employees
              .filter((employee) => assignedProfileIds.includes(employee.profileId))
              .map((employee) => employee.name)
              .join(", ")
          : "No one yet"}
      </p>
      <p className="mt-4 text-xs text-[#829ab1]">{dateLabel}</p>

      <EditProjectForm
        project={project}
        employees={employees}
        managers={managers}
        assignedProfileIds={assignedProfileIds}
      />
      <form
        action={deleteWorkspaceProject}
        onSubmit={(event) => {
          if (!window.confirm(`Permanently remove "${project.title}" and its assignments?`)) {
            event.preventDefault();
          }
        }}
        className="mt-3"
      >
        <input type="hidden" name="projectId" value={project.id} />
        <button className="text-sm font-semibold text-red-700 hover:underline">Remove project</button>
      </form>
    </article>
  );
}
