"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { isWorkspaceEmailConfigured, sendWorkspaceEmailBatch } from "@/lib/email";

const messageSchema = z.object({
  recipientProfileId: z.uuid(),
  replyTo: z.uuid().optional(),
  subject: z.string().trim().min(2).max(150),
  body: z.string().trim().min(1).max(5000),
  sendEmail: z.boolean(),
});

export async function sendWorkspaceMessage(
  _previousState: { error?: string; success?: string } | null,
  formData: FormData,
) {
  const parsed = messageSchema.safeParse({
    recipientProfileId: formData.get("recipientProfileId"),
    replyTo: formData.get("replyTo") || undefined,
    subject: formData.get("subject"),
    body: formData.get("body"),
    sendEmail: formData.get("sendEmail") === "on",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the message details." };
  }

  const { supabase, user, profile } = await requireUser();
  if (!profile.organization_id) {
    return { error: "Your account is not assigned to an organisation." };
  }

  if (parsed.data.sendEmail) {
    if (profile.role === "employee") {
      return { error: "Only workspace managers can send an email copy to employees." };
    }
    if (!isWorkspaceEmailConfigured()) {
      return {
        error: "Email is not configured yet. Add the Resend settings on the server before selecting email delivery.",
      };
    }
  }

  const { data: recipient, error: recipientError } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", parsed.data.recipientProfileId)
    .eq("organization_id", profile.organization_id)
    .eq("is_active", true)
    .maybeSingle();

  if (recipientError) {
    return { error: `The recipient could not be verified: ${recipientError.message}` };
  }
  if (!recipient) {
    return { error: "Choose an active recipient from your organisation." };
  }
  if (profile.role === "employee" && !["administrator", "manager", "supervisor"].includes(recipient.role)) {
    return { error: "Employees can send private messages to workspace managers and supervisors." };
  }

  if (parsed.data.replyTo) {
    const { data: parent, error: parentError } = await supabase
      .from("workspace_messages")
      .select("sender_profile_id, recipient_profile_id")
      .eq("id", parsed.data.replyTo)
      .eq("organization_id", profile.organization_id)
      .maybeSingle();

    if (parentError) {
      return { error: `The conversation could not be verified: ${parentError.message}` };
    }
    if (
      !parent ||
      !(
        (parent.sender_profile_id === user.id &&
          parent.recipient_profile_id === recipient.id) ||
        (parent.recipient_profile_id === user.id &&
          parent.sender_profile_id === recipient.id)
      )
    ) {
      return { error: "Reply to a message in a conversation with this recipient." };
    }
  }

  let recipientEmail: string | undefined;
  if (parsed.data.sendEmail) {
    if (recipient.role !== "employee") {
      return { error: "Email copies can only be sent to employee accounts." };
    }
    const { data: employee, error: employeeError } = await supabase
      .from("employees")
      .select("email")
      .eq("organization_id", profile.organization_id)
      .eq("profile_id", recipient.id)
      .eq("employment_status", "active")
      .maybeSingle();

    if (employeeError) {
      return { error: `The employee email could not be loaded: ${employeeError.message}` };
    }
    if (!employee?.email) {
      return { error: "This employee does not have an active work email address." };
    }
    recipientEmail = employee.email;
  }

  const { error: insertError } = await supabase.from("workspace_messages").insert({
    organization_id: profile.organization_id,
    sender_profile_id: user.id,
    recipient_profile_id: recipient.id,
    subject: parsed.data.subject,
    body: parsed.data.body,
    reply_to: parsed.data.replyTo ?? null,
  });

  if (insertError) {
    return { error: `The message could not be saved: ${insertError.message}` };
  }

  revalidatePath("/messages");
  if (recipientEmail) {
    const delivery = await sendWorkspaceEmailBatch(
      [recipientEmail],
      parsed.data.subject,
      parsed.data.body,
    );
    if (delivery.failed > 0) {
      return {
        error: `The message was saved in the workspace, but the email could not be delivered: ${delivery.error}`,
      };
    }
    return { success: "Private message sent and emailed to the employee." };
  }

  return { success: "Private message sent." };
}

export async function markWorkspaceMessageRead(formData: FormData) {
  const messageId = z.uuid().safeParse(formData.get("messageId"));
  if (!messageId.success) {
    throw new Error("The message ID is invalid.");
  }

  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("workspace_messages")
    .update({ read_at: new Date().toISOString() })
    .eq("id", messageId.data)
    .eq("recipient_profile_id", user.id)
    .is("read_at", null)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(`The message could not be marked as read: ${error.message}`);
  }
  if (!data) {
    throw new Error("The message was not found or has already been read.");
  }

  revalidatePath("/messages");
}
