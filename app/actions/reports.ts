"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole, requireUser } from "@/lib/auth";

const reportSchema = z.object({
  title: z.string().trim().min(2).max(150),
  body: z.string().trim().min(1).max(5000),
  projectId: z.uuid().optional(),
  recipientProfileId: z.uuid().optional(),
});

export async function createWorkspaceReport(
  _previousState: { error?: string; success?: string } | null,
  formData: FormData,
) {
  const parsed = reportSchema.safeParse({
    title: formData.get("title"),
    body: formData.get("body"),
    projectId: formData.get("projectId") || undefined,
    recipientProfileId: formData.get("recipientProfileId") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the report details." };
  }

  const { supabase, user, profile } = await requireUser();
  if (!profile.organization_id) {
    return { error: "Your account is not assigned to an organisation." };
  }

  let recipientProfileId: string | undefined;
  if (profile.role === "employee") {
    if (!parsed.data.projectId) {
      return { error: "Select one of your projects so the report reaches its assigned manager." };
    }

    const { data: project, error: projectError } = await supabase
      .from("workspace_projects")
      .select("id, manager_profile_id")
      .eq("id", parsed.data.projectId)
      .eq("organization_id", profile.organization_id)
      .maybeSingle();

    if (projectError) {
      return { error: `The project manager could not be verified: ${projectError.message}` };
    }
    if (!project?.manager_profile_id) {
      return { error: "This project does not have an assigned manager yet." };
    }
    recipientProfileId = project.manager_profile_id;
  } else if (profile.role === "manager" || profile.role === "supervisor") {
    if (!parsed.data.recipientProfileId) {
      return { error: "Select an administrator to receive this report." };
    }
    recipientProfileId = parsed.data.recipientProfileId;
  } else if (profile.role === "administrator") {
    if (!parsed.data.recipientProfileId) {
      return { error: "Select a workspace manager or another administrator." };
    }
    recipientProfileId = parsed.data.recipientProfileId;
  } else {
    return { error: "Your account cannot submit workspace reports." };
  }

  const { error } = await supabase.from("workspace_reports").insert({
    organization_id: profile.organization_id,
    project_id: profile.role === "employee" ? parsed.data.projectId : null,
    reporter_profile_id: user.id,
    recipient_profile_id: recipientProfileId,
    title: parsed.data.title,
    body: parsed.data.body,
  });

  if (error) {
    return { error: `The report could not be submitted: ${error.message}` };
  }

  revalidatePath("/reports");
  revalidatePath("/dashboard");
  return { success: "Report submitted to the selected recipient." };
}

export async function replyToWorkspaceReport(
  _previousState: { error?: string; success?: string } | null,
  formData: FormData,
) {
  const parsed = z.object({
    reportId: z.uuid(),
    body: z.string().trim().min(1).max(5000),
  }).safeParse({
    reportId: formData.get("reportId"),
    body: formData.get("body"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Write a reply before sending." };
  }

  const { supabase, user, profile } = await requireUser();
  const { error } = await supabase.from("workspace_report_replies").insert({
    organization_id: profile.organization_id,
    report_id: parsed.data.reportId,
    sender_profile_id: user.id,
    body: parsed.data.body,
  });

  if (error) {
    return { error: `The reply could not be saved: ${error.message}` };
  }

  revalidatePath("/reports");
  return { success: "Reply sent." };
}

export async function updateWorkspaceReportStatus(
  _previousState: { error?: string; success?: string } | null,
  formData: FormData,
) {
  const parsed = z.object({
    reportId: z.uuid(),
    status: z.enum(["open", "in_progress", "resolved"]),
  }).safeParse({
    reportId: formData.get("reportId"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Choose a valid report status." };
  }

  const { supabase, profile } = await requireRole(["administrator", "manager", "supervisor"]);
  const { data, error } = await supabase
    .from("workspace_reports")
    .update({ status: parsed.data.status, updated_at: new Date().toISOString() })
    .eq("id", parsed.data.reportId)
    .eq("organization_id", profile.organization_id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: `The report status could not be updated: ${error.message}` };
  }
  if (!data) {
    return { error: "This report is not assigned to you or no longer exists." };
  }

  revalidatePath("/reports");
  return { success: "Report status updated." };
}
