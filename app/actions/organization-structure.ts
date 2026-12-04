"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";

type ActionState = { error?: string; success?: string } | null;

const uuidOrEmpty = z.union([z.uuid(), z.literal("")]).optional();

async function validateManager(
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>,
  organizationId: string,
  profileId: string | null,
) {
  if (!profileId) return null;

  const { data: manager, error } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", profileId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (error) return `The manager could not be verified: ${error.message}`;
  if (!manager || !manager.is_active || !["manager", "supervisor"].includes(manager.role)) {
    return "Choose an active manager or supervisor from this organisation.";
  }
  return null;
}

async function validateDepartment(
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>,
  organizationId: string,
  departmentId: string | null,
) {
  if (!departmentId) return null;

  const { data, error } = await supabase
    .from("departments")
    .select("id")
    .eq("id", departmentId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (error) return `The department could not be verified: ${error.message}`;
  if (!data) return "Choose a department from this organisation.";
  return null;
}

export async function manageOrganizationStructure(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const action = z.enum([
    "create_department",
    "update_department",
    "delete_department",
    "create_team",
    "update_team",
    "delete_team",
    "assign_employee",
  ]).safeParse(formData.get("action"));
  if (!action.success) {
    return { error: "Choose a valid department or team action." };
  }

  const { supabase, profile } = await requireRole(["administrator"]);
  const organizationId = profile.organization_id;
  if (!organizationId) {
    return { error: "Your account is not assigned to an organisation." };
  }

  if (action.data === "create_department" || action.data === "update_department") {
    const parsed = z.object({
      departmentId: action.data === "update_department" ? z.uuid() : z.uuid().optional(),
      name: z.string().trim().min(2).max(100),
      description: z.string().trim().max(500).optional(),
      managerProfileId: uuidOrEmpty,
    }).safeParse({
      departmentId: formData.get("departmentId") || undefined,
      name: formData.get("name"),
      description: formData.get("description") || undefined,
      managerProfileId: formData.get("managerProfileId") || undefined,
    });

    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Check the department details." };
    }

    const managerProfileId = parsed.data.managerProfileId || null;
    const managerError = await validateManager(supabase, organizationId, managerProfileId);
    if (managerError) return { error: managerError };

    const values = {
      name: parsed.data.name,
      description: parsed.data.description || null,
      manager_profile_id: managerProfileId,
    };
    const query = action.data === "create_department"
      ? supabase.from("departments").insert({ ...values, organization_id: organizationId })
      : supabase
          .from("departments")
          .update(values)
          .eq("id", parsed.data.departmentId)
          .eq("organization_id", organizationId);
    const { data, error } = await query.select("id").maybeSingle();

    if (error) {
      return { error: `The department could not be saved: ${error.message}` };
    }
    if (!data) {
      return { error: "The department was not found or could not be saved." };
    }

    revalidatePath("/departments");
    revalidatePath("/employees");
    return { success: action.data === "create_department" ? "Department created." : "Department updated." };
  }

  if (action.data === "delete_department") {
    const departmentId = z.uuid().safeParse(formData.get("departmentId"));
    if (!departmentId.success) return { error: "The department ID is invalid." };

    const { data, error } = await supabase
      .from("departments")
      .delete()
      .eq("id", departmentId.data)
      .eq("organization_id", organizationId)
      .select("id")
      .maybeSingle();
    if (error) return { error: `The department could not be deleted: ${error.message}` };
    if (!data) return { error: "The department was not found." };

    revalidatePath("/departments");
    revalidatePath("/employees");
    return { success: "Department deleted. Existing employees are no longer assigned to it." };
  }

  if (action.data === "create_team" || action.data === "update_team") {
    const parsed = z.object({
      teamId: action.data === "update_team" ? z.uuid() : z.uuid().optional(),
      name: z.string().trim().min(2).max(100),
      departmentId: uuidOrEmpty,
      supervisorProfileId: uuidOrEmpty,
    }).safeParse({
      teamId: formData.get("teamId") || undefined,
      name: formData.get("name"),
      departmentId: formData.get("departmentId") || undefined,
      supervisorProfileId: formData.get("supervisorProfileId") || undefined,
    });

    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Check the team details." };
    }

    const departmentId = parsed.data.departmentId || null;
    const supervisorProfileId = parsed.data.supervisorProfileId || null;
    const departmentError = await validateDepartment(supabase, organizationId, departmentId);
    if (departmentError) return { error: departmentError };
    const supervisorError = await validateManager(supabase, organizationId, supervisorProfileId);
    if (supervisorError) return { error: supervisorError };

    const values = {
      name: parsed.data.name,
      department_id: departmentId,
      supervisor_profile_id: supervisorProfileId,
    };
    const query = action.data === "create_team"
      ? supabase.from("teams").insert({ ...values, organization_id: organizationId })
      : supabase
          .from("teams")
          .update(values)
          .eq("id", parsed.data.teamId)
          .eq("organization_id", organizationId);
    const { data, error } = await query.select("id").maybeSingle();

    if (error) return { error: `The team could not be saved: ${error.message}` };
    if (!data) return { error: "The team was not found or could not be saved." };

    revalidatePath("/departments");
    revalidatePath("/employees");
    return { success: action.data === "create_team" ? "Team created." : "Team updated." };
  }

  const parsed = z.object({
    employeeProfileId: z.uuid(),
    departmentId: uuidOrEmpty,
    teamId: uuidOrEmpty,
    supervisorProfileId: uuidOrEmpty,
  }).safeParse({
    employeeProfileId: formData.get("employeeProfileId"),
    departmentId: formData.get("departmentId") || undefined,
    teamId: formData.get("teamId") || undefined,
    supervisorProfileId: formData.get("supervisorProfileId") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the employee assignment." };
  }

  const departmentId = parsed.data.departmentId || null;
  const teamId = parsed.data.teamId || null;
  const supervisorProfileId = parsed.data.supervisorProfileId || null;
  const departmentError = await validateDepartment(supabase, organizationId, departmentId);
  if (departmentError) return { error: departmentError };
  const supervisorError = await validateManager(supabase, organizationId, supervisorProfileId);
  if (supervisorError) return { error: supervisorError };

  if (teamId) {
    const { data: team, error: teamError } = await supabase
      .from("teams")
      .select("id, department_id")
      .eq("id", teamId)
      .eq("organization_id", organizationId)
      .maybeSingle();
    if (teamError) return { error: `The team could not be verified: ${teamError.message}` };
    if (!team || team.department_id !== departmentId) {
      return { error: "Choose a team that belongs to the selected department." };
    }
  }

  const { data: employee, error: employeeError } = await supabase
    .from("employees")
    .update({
      department_id: departmentId,
      team_id: teamId,
      supervisor_profile_id: supervisorProfileId,
    })
    .eq("organization_id", organizationId)
    .eq("profile_id", parsed.data.employeeProfileId)
    .eq("employment_status", "active")
    .select("profile_id")
    .maybeSingle();

  if (employeeError) {
    return { error: `The employee assignment could not be saved: ${employeeError.message}` };
  }
  if (!employee) {
    return { error: "The active employee record was not found." };
  }

  revalidatePath("/departments");
  revalidatePath("/employees");
  revalidatePath("/schedule");
  return { success: "Employee department, team, and supervisor assignments saved." };
}
