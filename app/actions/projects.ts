"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";

const projectSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional(),
  dueDate: z.iso.date().optional(),
  assigneeProfileIds: z.array(z.uuid()).min(1).max(500),
});

export async function createWorkspaceProject(
  _previousState: { error?: string; success?: string } | null,
  formData: FormData,
) {
  const parsed = projectSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    dueDate: formData.get("dueDate") || undefined,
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
  });

  if (error) {
    return { error: `The project could not be saved: ${error.message}` };
  }

  revalidatePath("/projects");
  revalidatePath("/dashboard");
  return {
    success: `Project created and assigned to ${new Set(parsed.data.assigneeProfileIds).size} employee(s).`,
  };
}
