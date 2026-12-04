"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { isWorkspaceEmailConfigured, sendWorkspaceEmailBatch } from "@/lib/email";

const announcementSchema = z.object({
  title: z.string().trim().min(2).max(150),
  body: z.string().trim().min(1).max(5000),
  sendEmail: z.boolean(),
});

export async function publishWorkspaceAnnouncement(
  _previousState: { error?: string; success?: string } | null,
  formData: FormData,
) {
  const parsed = announcementSchema.safeParse({
    title: formData.get("title"),
    body: formData.get("body"),
    sendEmail: formData.get("sendEmail") === "on",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the announcement details." };
  }

  const { supabase, user, profile } = await requireRole([
    "administrator",
    "manager",
    "supervisor",
  ]);
  if (!profile.organization_id) {
    return { error: "Your account is not assigned to an organisation." };
  }
  if (parsed.data.sendEmail && !isWorkspaceEmailConfigured()) {
    return {
      error: "Email is not configured yet. Add the Resend settings on the server before selecting email delivery.",
    };
  }

  const { data: announcement, error: insertError } = await supabase
    .from("workspace_announcements")
    .insert({
      organization_id: profile.organization_id,
      created_by: user.id,
      title: parsed.data.title,
      body: parsed.data.body,
    })
    .select("id")
    .single();

  if (insertError || !announcement) {
    return { error: `The announcement could not be published: ${insertError?.message ?? "No record returned."}` };
  }

  revalidatePath("/announcements");
  revalidatePath("/dashboard");

  if (!parsed.data.sendEmail) {
    return { success: "Announcement published in the workspace." };
  }

  const recipients: string[] = [];
  let offset = 0;
  const pageSize = 500;
  while (true) {
    const { data: employees, error: employeesError } = await supabase
      .from("employees")
      .select("profile_id, email")
      .eq("organization_id", profile.organization_id)
      .eq("employment_status", "active")
      .range(offset, offset + pageSize - 1);

    if (employeesError) {
      return {
        error: `Announcement published, but employee email addresses could not be loaded: ${employeesError.message}`,
      };
    }

    const employeeRows = employees ?? [];
    if (employeeRows.length > 0) {
      const { data: activeProfiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id")
        .in("id", employeeRows.map((employee) => employee.profile_id))
        .eq("is_active", true);

      if (profilesError) {
        return {
          error: `Announcement published, but active employee accounts could not be verified: ${profilesError.message}`,
        };
      }

      const activeProfileIds = new Set((activeProfiles ?? []).map((activeProfile) => activeProfile.id));
      recipients.push(
        ...employeeRows
          .filter((employee) => employee.profile_id !== user.id && activeProfileIds.has(employee.profile_id))
          .map((employee) => employee.email),
      );
    }

    if (!employees || employees.length < pageSize) break;
    offset += pageSize;
  }

  if (recipients.length === 0) {
    return { success: "Announcement published. There are no active employee email addresses to notify." };
  }

  const delivery = await sendWorkspaceEmailBatch(
    recipients,
    parsed.data.title,
    parsed.data.body,
  );
  if (delivery.failed > 0) {
    return {
      error: `Announcement published in the workspace; email delivery succeeded for ${delivery.sent} of ${recipients.length} employees. ${delivery.error ?? ""}`.trim(),
    };
  }

  return { success: `Announcement published and emailed to ${delivery.sent} employees.` };
}

export async function updateWorkspaceAnnouncement(
  _previousState: { error?: string; success?: string } | null,
  formData: FormData,
) {
  const parsed = announcementSchema
    .omit({ sendEmail: true })
    .extend({ announcementId: z.uuid() })
    .safeParse({
      announcementId: formData.get("announcementId"),
      title: formData.get("title"),
      body: formData.get("body"),
    });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the announcement details." };
  }

  const { supabase, profile } = await requireRole(["administrator", "manager"]);
  const { data, error } = await supabase
    .from("workspace_announcements")
    .update({
      title: parsed.data.title,
      body: parsed.data.body,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.announcementId)
    .eq("organization_id", profile.organization_id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: `The announcement could not be updated: ${error.message}` };
  }
  if (!data) {
    return { error: "This announcement was not found in your organisation." };
  }

  revalidatePath("/announcements");
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
  return { success: "Announcement updated." };
}

export async function deleteWorkspaceAnnouncement(formData: FormData) {
  const announcementId = z.uuid().safeParse(formData.get("announcementId"));
  if (!announcementId.success) {
    throw new Error("The announcement ID is invalid.");
  }

  const { supabase, profile } = await requireRole(["administrator", "manager"]);
  const { data, error } = await supabase
    .from("workspace_announcements")
    .delete()
    .eq("id", announcementId.data)
    .eq("organization_id", profile.organization_id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(`The announcement could not be removed: ${error.message}`);
  }
  if (!data) {
    throw new Error("This announcement was not found in your organisation.");
  }

  revalidatePath("/announcements");
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}
