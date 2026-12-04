"use client";

import { useActionState } from "react";
import { FolderPlus } from "lucide-react";
import { createWorkspaceProject } from "@/app/actions/projects";

type EmployeeOption = { profileId: string; name: string };
type ManagerOption = { profileId: string; name: string; role: string };

export function ProjectForm({
  employees,
  managers,
}: {
  employees: EmployeeOption[];
  managers: ManagerOption[];
}) {
  const [state, formAction, pending] = useActionState(createWorkspaceProject, null);

  return (
    <details className="mb-5 rounded-xl border border-[#e1e8ef] bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 font-semibold text-[#087f71]">
        <FolderPlus size={18} />
        Create and assign a project
      </summary>
      <form action={formAction} className="grid gap-4 border-t border-[#edf1f5] p-5 sm:grid-cols-2">
        <label className="text-sm font-semibold text-[#334e68]">
          Project name
          <input
            name="title"
            required
            minLength={2}
            maxLength={120}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal"
            placeholder="Customer onboarding"
          />
        </label>
        <fieldset className="text-sm font-semibold text-[#334e68]">
          <legend>Assign to employee(s)</legend>
          <div className="mt-1.5 max-h-36 overflow-y-auto rounded-lg border border-[#d9e2ec] p-2">
            {employees.map((employee) => (
              <label key={employee.profileId} className="flex items-center gap-2 rounded px-2 py-1.5 font-normal hover:bg-[#f8fafb]">
                <input type="checkbox" name="assigneeProfileIds" value={employee.profileId} className="accent-[#087f71]" />
                {employee.name}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs font-normal text-[#829ab1]">Choose at least one active employee.</p>
        </fieldset>
        <label className="text-sm font-semibold text-[#334e68] sm:col-span-2">
          Project manager
          <select
            name="managerProfileId"
            required
            defaultValue=""
            className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] bg-white px-3 font-normal"
          >
            <option value="" disabled>Select the manager responsible for this project</option>
            {managers.map((manager) => (
              <option key={manager.profileId} value={manager.profileId}>
                {manager.name} — {manager.role}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold text-[#334e68] sm:col-span-2">
          Description
          <textarea
            name="description"
            maxLength={2000}
            rows={3}
            className="mt-1.5 w-full rounded-lg border border-[#d9e2ec] px-3 py-2 font-normal"
            placeholder="What needs to be done?"
          />
        </label>
        <label className="text-sm font-semibold text-[#334e68]">
          Due date <span className="font-normal text-[#829ab1]">(optional)</span>
          <input
            name="dueDate"
            type="date"
            className="mt-1.5 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal"
          />
        </label>
        {state?.error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 sm:col-span-2">
            {state.error}
          </p>
        )}
        {state?.success && (
          <p role="status" className="rounded-lg bg-[#e8f7f4] p-3 text-sm text-[#087f71] sm:col-span-2">
            {state.success}
          </p>
        )}
        <button
          disabled={pending || employees.length === 0 || managers.length === 0}
          className="h-10 w-fit rounded-lg bg-[#087f71] px-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60"
        >
          {pending ? "Creating project..." : "Create project"}
        </button>
        {employees.length === 0 && (
          <p className="text-sm text-[#627d98]">Invite and activate an employee before assigning a project.</p>
        )}
        {managers.length === 0 && (
          <p className="text-sm text-[#627d98]">Activate a manager or supervisor before creating a project.</p>
        )}
      </form>
    </details>
  );
}
