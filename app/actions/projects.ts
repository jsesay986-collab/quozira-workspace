"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";

const projectSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional(),
  dueDate: z.iso.date().optional(),
  managerProfileId: z.uuid(),
  assigneeProfileIds: z.array(z.uuid()).min(1).max(500),
});

const projectUpdateSchema = projectSchema.extend({
  projectId: z.uuid(),
  status: z.enum(["active", "on_hold", "completed"]),
  assigneeProfileIds: z.array(z.uuid()).max(500),
});

export async function createWorkspaceProject(
  _previousState: { error?: string; success?: string } | null,
  formData: FormData,
) {
  const parsed = projectSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    dueDate: formData.get("dueDate") || undefined,
    managerProfileId: formData.get("managerProfileId"),
    assigneeProfileIds: formData.getAll("assigneeProfileIds"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the project details." };
  }

  const { supabase } = await requireRole(["administrator", "manager"]);
  const { error } = await supabase.rpc("create_workspace_project", {
    p_title: parsed.data.title,
    p_description: parsed.data.description ?? "",
    p_due_date: parsed.data.dueDate ?? null,
    p_assignee_profile_ids: [...new Set(parsed.data.assigneeProfileIds)],
    p_manager_profile_id: parsed.data.managerProfileId,
  });

  if (error) {
    return { error: `The project could not be saved: ${error.message}` };
  }

  revalidatePath("/projects");
  revalidatePath("/messages");
  revalidatePath("/reports");
  revalidatePath("/performance");
  revalidatePath("/dashboard");
  return {
    success: `Project created and assigned to ${new Set(parsed.data.assigneeProfileIds).size} employee(s).`,
  };
}

export async function updateWorkspaceProject(
  _previousState: { error?: string; success?: string } | null,
  formData: FormData,
) {
  const parsed = projectUpdateSchema.safeParse({
    projectId: formData.get("projectId"),
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    dueDate: formData.get("dueDate") || undefined,
    status: formData.get("status"),
    managerProfileId: formData.get("managerProfileId"),
    assigneeProfileIds: formData.getAll("assigneeProfileIds"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the project details." };
  }

  const { supabase } = await requireRole(["administrator", "manager"]);
  const { error } = await supabase.rpc("update_workspace_project", {
    p_project_id: parsed.data.projectId,
    p_title: parsed.data.title,
    p_description: parsed.data.description ?? "",
    p_due_date: parsed.data.dueDate ?? null,
    p_status: parsed.data.status,
    p_assignee_profile_ids: [...new Set(parsed.data.assigneeProfileIds)],
    p_manager_profile_id: parsed.data.managerProfileId,
  });

  if (error) {
    return { error: `The project could not be updated: ${error.message}` };
  }

  revalidatePath("/projects");
  revalidatePath("/messages");
  revalidatePath("/reports");
  revalidatePath("/performance");
  revalidatePath("/dashboard");
  return { success: "Project updated and employee assignments refreshed." };
}

export async function deleteWorkspaceProject(formData: FormData) {
  const projectId = z.uuid().safeParse(formData.get("projectId"));
  if (!projectId.success) {
    throw new Error("The project ID is invalid.");
  }

  const { supabase } = await requireRole(["administrator", "manager"]);
  const { error } = await supabase.rpc("delete_workspace_project", {
    p_project_id: projectId.data,
  });

  if (error) {
    throw new Error(`The project could not be removed: ${error.message}`);
  }

  revalidatePath("/projects");
  revalidatePath("/messages");
  revalidatePath("/reports");
  revalidatePath("/performance");
  revalidatePath("/dashboard");
}
