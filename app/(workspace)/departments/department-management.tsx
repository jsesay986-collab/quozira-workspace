"use client";

import { useActionState } from "react";
import { manageOrganizationStructure } from "@/app/actions/organization-structure";

type ManagerOption = { id: string; name: string; role: string };
type Department = {
  id: string;
  name: string;
  description: string | null;
  manager_profile_id: string | null;
};
type Team = {
  id: string;
  name: string;
  department_id: string | null;
  supervisor_profile_id: string | null;
};
type Employee = {
  profile_id: string;
  name: string;
  job_title: string | null;
  department_id: string | null;
  team_id: string | null;
  supervisor_profile_id: string | null;
};

function ActionMessage({ state }: { state: { error?: string; success?: string } | null }) {
  if (state?.error) {
    return <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>;
  }
  if (state?.success) {
    return <p role="status" className="mt-3 rounded-lg bg-[#e8f7f4] p-3 text-sm text-[#087f71]">{state.success}</p>;
  }
  return null;
}

function ManagerSelect({
  managers,
  name,
  value,
  label,
}: {
  managers: ManagerOption[];
  name: string;
  value: string | null;
  label: string;
}) {
  return (
    <label className="text-sm font-semibold text-[#334e68]">
      {label}
      <select
        name={name}
        defaultValue={value ?? ""}
        className="mt-1 h-10 w-full rounded-lg border border-[#d9e2ec] bg-white px-3 font-normal"
      >
        <option value="">Unassigned</option>
        {managers.map((manager) => (
          <option key={manager.id} value={manager.id}>
            {manager.name} — {manager.role}
          </option>
        ))}
      </select>
    </label>
  );
}

export function DepartmentCreateForm({ managers }: { managers: ManagerOption[] }) {
  const [state, formAction, pending] = useActionState(manageOrganizationStructure, null);

  return (
    <section className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
      <h2 className="font-bold text-[#102a43]">Add a department</h2>
      <form action={formAction} className="mt-4 grid gap-3">
        <input type="hidden" name="action" value="create_department" />
        <label className="text-sm font-semibold text-[#334e68]">
          Department name
          <input name="name" required minLength={2} maxLength={100} className="mt-1 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal" />
        </label>
        <label className="text-sm font-semibold text-[#334e68]">
          Description
          <textarea name="description" maxLength={500} rows={2} className="mt-1 w-full rounded-lg border border-[#d9e2ec] px-3 py-2 font-normal" />
        </label>
        <ManagerSelect managers={managers} name="managerProfileId" value={null} label="Department manager" />
        <ActionMessage state={state} />
        <button disabled={pending} className="h-10 w-fit rounded-lg bg-[#087f71] px-4 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "Creating..." : "Create department"}
        </button>
      </form>
    </section>
  );
}

export function TeamCreateForm({
  departments,
  managers,
}: {
  departments: Department[];
  managers: ManagerOption[];
}) {
  const [state, formAction, pending] = useActionState(manageOrganizationStructure, null);

  return (
    <section className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
      <h2 className="font-bold text-[#102a43]">Add a team</h2>
      <form action={formAction} className="mt-4 grid gap-3">
        <input type="hidden" name="action" value="create_team" />
        <label className="text-sm font-semibold text-[#334e68]">
          Team name
          <input name="name" required minLength={2} maxLength={100} className="mt-1 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal" />
        </label>
        <label className="text-sm font-semibold text-[#334e68]">
          Department
          <select name="departmentId" defaultValue="" className="mt-1 h-10 w-full rounded-lg border border-[#d9e2ec] bg-white px-3 font-normal">
            <option value="">No department</option>
            {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
          </select>
        </label>
        <ManagerSelect managers={managers} name="supervisorProfileId" value={null} label="Team supervisor" />
        <ActionMessage state={state} />
        <button disabled={pending} className="h-10 w-fit rounded-lg bg-[#087f71] px-4 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "Creating..." : "Create team"}
        </button>
      </form>
    </section>
  );
}

function DepartmentCard({
  department,
  managers,
  managerName,
}: {
  department: Department;
  managers: ManagerOption[];
  managerName: string;
}) {
  const [state, formAction, pending] = useActionState(manageOrganizationStructure, null);

  return (
    <article className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
      <h2 className="font-bold text-[#102a43]">{department.name}</h2>
      <p className="mt-2 text-sm text-[#627d98]">{department.description || "No description provided."}</p>
      <p className="mt-2 text-xs text-[#829ab1]">Manager: {managerName}</p>
      <details className="mt-4 border-t border-[#edf1f5] pt-3">
        <summary className="cursor-pointer text-sm font-semibold text-[#087f71]">Edit department</summary>
        <form action={formAction} className="mt-3 grid gap-3">
          <input type="hidden" name="action" value="update_department" />
          <input type="hidden" name="departmentId" value={department.id} />
          <label className="text-sm font-semibold text-[#334e68]">
            Name
            <input name="name" required minLength={2} maxLength={100} defaultValue={department.name} className="mt-1 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal" />
          </label>
          <label className="text-sm font-semibold text-[#334e68]">
            Description
            <textarea name="description" maxLength={500} rows={2} defaultValue={department.description ?? ""} className="mt-1 w-full rounded-lg border border-[#d9e2ec] px-3 py-2 font-normal" />
          </label>
          <ManagerSelect managers={managers} name="managerProfileId" value={department.manager_profile_id} label="Department manager" />
          <ActionMessage state={state} />
          <button disabled={pending} className="h-9 w-fit rounded-lg bg-[#087f71] px-3 text-sm font-semibold text-white disabled:opacity-60">
            {pending ? "Saving..." : "Save department"}
          </button>
        </form>
      </details>
      <form
        action={formAction}
        onSubmit={(event) => {
          if (!window.confirm(`Delete department "${department.name}"? Employees will become unassigned.`)) event.preventDefault();
        }}
        className="mt-3"
      >
        <input type="hidden" name="action" value="delete_department" />
        <input type="hidden" name="departmentId" value={department.id} />
        <button disabled={pending} className="text-sm font-semibold text-red-700 hover:underline">
          Delete department
        </button>
      </form>
    </article>
  );
}

function TeamCard({
  team,
  departments,
  managers,
  departmentName,
}: {
  team: Team;
  departments: Department[];
  managers: ManagerOption[];
  departmentName: string;
}) {
  const [state, formAction, pending] = useActionState(manageOrganizationStructure, null);

  return (
    <article className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
      <h3 className="font-semibold text-[#102a43]">{team.name}</h3>
      <p className="mt-1 text-xs text-[#829ab1]">{departmentName}</p>
      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-semibold text-[#087f71]">Edit team</summary>
        <form action={formAction} className="mt-3 grid gap-3">
          <input type="hidden" name="action" value="update_team" />
          <input type="hidden" name="teamId" value={team.id} />
          <label className="text-sm font-semibold text-[#334e68]">
            Name
            <input name="name" required minLength={2} maxLength={100} defaultValue={team.name} className="mt-1 h-10 w-full rounded-lg border border-[#d9e2ec] px-3 font-normal" />
          </label>
          <label className="text-sm font-semibold text-[#334e68]">
            Department
            <select name="departmentId" defaultValue={team.department_id ?? ""} className="mt-1 h-10 w-full rounded-lg border border-[#d9e2ec] bg-white px-3 font-normal">
              <option value="">No department</option>
              {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
            </select>
          </label>
          <ManagerSelect managers={managers} name="supervisorProfileId" value={team.supervisor_profile_id} label="Team supervisor" />
          <ActionMessage state={state} />
          <button disabled={pending} className="h-9 w-fit rounded-lg bg-[#087f71] px-3 text-sm font-semibold text-white disabled:opacity-60">
            {pending ? "Saving..." : "Save team"}
          </button>
        </form>
      </details>
      <form
        action={formAction}
        onSubmit={(event) => {
          if (!window.confirm(`Delete team "${team.name}"? Employees will become unassigned from it.`)) event.preventDefault();
        }}
        className="mt-3"
      >
        <input type="hidden" name="action" value="delete_team" />
        <input type="hidden" name="teamId" value={team.id} />
        <button disabled={pending} className="text-sm font-semibold text-red-700 hover:underline">Delete team</button>
      </form>
    </article>
  );
}

function EmployeeStructureForm({
  employee,
  departments,
  teams,
  managers,
}: {
  employee: Employee;
  departments: Department[];
  teams: Team[];
  managers: ManagerOption[];
}) {
  const [state, formAction, pending] = useActionState(manageOrganizationStructure, null);

  return (
    <form action={formAction} className="grid gap-3 rounded-lg border border-[#edf1f5] p-4 md:grid-cols-[1.2fr_1fr_1fr_1fr_auto] md:items-end">
      <input type="hidden" name="action" value="assign_employee" />
      <input type="hidden" name="employeeProfileId" value={employee.profile_id} />
      <div>
        <p className="font-semibold text-[#102a43]">{employee.name}</p>
        <p className="text-xs text-[#829ab1]">{employee.job_title || "Employee"}</p>
      </div>
      <label className="text-xs font-semibold text-[#627d98]">
        Department
        <select name="departmentId" defaultValue={employee.department_id ?? ""} className="mt-1 h-9 w-full rounded-lg border border-[#d9e2ec] bg-white px-2 text-sm font-normal text-[#334e68]">
          <option value="">Unassigned</option>
          {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
        </select>
      </label>
      <label className="text-xs font-semibold text-[#627d98]">
        Team
        <select name="teamId" defaultValue={employee.team_id ?? ""} className="mt-1 h-9 w-full rounded-lg border border-[#d9e2ec] bg-white px-2 text-sm font-normal text-[#334e68]">
          <option value="">Unassigned</option>
          {teams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}{team.department_id ? ` — ${departments.find((department) => department.id === team.department_id)?.name ?? "Department"}` : ""}
            </option>
          ))}
        </select>
      </label>
      <ManagerSelect managers={managers} name="supervisorProfileId" value={employee.supervisor_profile_id} label="Supervisor" />
      <button disabled={pending} className="h-9 rounded-lg border border-[#d9e2ec] px-3 text-sm font-semibold text-[#334e68] disabled:opacity-60">
        {pending ? "Saving..." : "Assign"}
      </button>
      <ActionMessage state={state} />
    </form>
  );
}

export function DepartmentManagement({
  departments,
  teams,
  employees,
  managers,
  managerNames,
  canManage,
}: {
  departments: Department[];
  teams: Team[];
  employees: Employee[];
  managers: ManagerOption[];
  managerNames: Record<string, string>;
  canManage: boolean;
}) {
  if (!canManage) {
    return (
      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {departments.map((department) => (
          <section key={department.id} className="rounded-xl border border-[#e1e8ef] bg-white p-5 shadow-sm">
            <h2 className="font-bold text-[#102a43]">{department.name}</h2>
            <p className="mt-2 text-sm text-[#627d98]">{department.description || "No description provided."}</p>
            <p className="mt-2 text-xs text-[#829ab1]">Manager: {managerNames[department.manager_profile_id ?? ""] ?? "Unassigned"}</p>
            <ul className="mt-4 space-y-2 border-t border-[#edf1f5] pt-3">
              {teams.filter((team) => team.department_id === department.id).map((team) => (
                <li key={team.id} className="text-sm text-[#486581]">{team.name}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    );
  }

  return (
    <div className="mt-6 grid gap-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <DepartmentCreateForm managers={managers} />
        <TeamCreateForm departments={departments} managers={managers} />
      </div>

      <section>
        <h2 className="mb-3 text-lg font-bold text-[#102a43]">Departments</h2>
        {departments.length === 0 ? (
          <p className="rounded-xl border border-[#e1e8ef] bg-white p-5 text-sm text-[#627d98]">No departments yet. Create one above.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {departments.map((department) => (
              <DepartmentCard
                key={department.id}
                department={department}
                managers={managers}
                managerName={managerNames[department.manager_profile_id ?? ""] ?? "Unassigned"}
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-[#102a43]">Teams</h2>
        {teams.length === 0 ? (
          <p className="rounded-xl border border-[#e1e8ef] bg-white p-5 text-sm text-[#627d98]">No teams yet. Create one above.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {teams.map((team) => (
              <TeamCard
                key={team.id}
                team={team}
                departments={departments}
                managers={managers}
                departmentName={departments.find((department) => department.id === team.department_id)?.name ?? "No department"}
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-[#102a43]">Assign employees</h2>
        {employees.length === 0 ? (
          <p className="rounded-xl border border-[#e1e8ef] bg-white p-5 text-sm text-[#627d98]">No active employees are available.</p>
        ) : (
          <div className="grid gap-3">
            {employees.map((employee) => (
              <EmployeeStructureForm
                key={employee.profile_id}
                employee={employee}
                departments={departments}
                teams={teams}
                managers={managers}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
