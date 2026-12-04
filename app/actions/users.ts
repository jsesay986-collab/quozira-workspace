"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/auth";

const inviteSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the employee's full name.").max(100),
  email: z.email("Enter a valid email address.").trim().toLowerCase(),
  jobTitle: z.string().trim().max(100).optional(),
  role: z.enum(["administrator", "manager", "supervisor", "employee"]),
});

export type InviteEmployeeState = {
  error?: string;
  success?: string;
} | null;

export async function inviteEmployee(
  _previousState: InviteEmployeeState,
  formData: FormData,
): Promise<InviteEmployeeState> {
  const parsed = inviteSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    jobTitle: formData.get("jobTitle") ?? "",
    role: formData.get("role"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the invitation details." };
  }

  const { user, profile } = await requireUser();
  if (profile.role !== "administrator") {
    return { error: "Only an administrator can invite employees." };
  }

  if (!profile.organization_id) {
    return { error: "Your account is not assigned to an organisation." };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      error:
        "Invitations are not configured yet. Add SUPABASE_SERVICE_ROLE_KEY to the Vercel project’s server environment variables.",
    };
  }

  const admin = createAdminClient();
  const { count: recentInvites, error: rateLimitError } = await admin
    .from("invitations")
    .select("id", { count: "exact", head: true })
    .eq("invited_by", user.id)
    .gte("created_at", new Date(Date.now() - 60_000).toISOString());

  if (rateLimitError) {
    return { error: `Could not verify invitation limits: ${rateLimitError.message}` };
  }
  if ((recentInvites ?? 0) >= 5) {
    return { error: "Invitation limit reached. Wait a minute before inviting more people." };
  }

  const { data: existingEmployee, error: employeeLookupError } = await admin
    .from("employees")
    .select("id")
    .eq("organization_id", profile.organization_id)
    .eq("email", parsed.data.email)
    .maybeSingle();

  if (employeeLookupError) {
    return { error: `Could not check employee records: ${employeeLookupError.message}` };
  }
  if (existingEmployee) {
    return { error: "This email is already an employee in your organisation." };
  }

  const { data: existingInvitation, error: invitationLookupError } = await admin
    .from("invitations")
    .select("id, status, expires_at")
    .eq("organization_id", profile.organization_id)
    .eq("email", parsed.data.email)
    .maybeSingle();

  if (invitationLookupError) {
    return { error: `Could not check invitations: ${invitationLookupError.message}` };
  }
  if (
    existingInvitation?.status === "pending" &&
    new Date(existingInvitation.expires_at).getTime() > Date.now()
  ) {
    return { error: "There is already a pending invitation for this email." };
  }

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

  const { data: invitation, error: authInviteError } =
    await admin.auth.admin.inviteUserByEmail(parsed.data.email, {
      data: { full_name: parsed.data.fullName },
      redirectTo: new URL("/auth/callback?next=/update-password", siteUrl).toString(),
    });

  if (authInviteError) {
    return {
      error:
        authInviteError.code === "email_exists"
          ? "This email already has a Quozira sign-in. Ask them to contact an administrator."
          : `Supabase could not send the invitation: ${authInviteError.message}`,
    };
  }

  if (!invitation.user) {
    return { error: "Supabase accepted the invitation but returned no user record." };
  }

  const { error: profileError } = await admin.from("profiles").upsert(
    {
      id: invitation.user.id,
      organization_id: profile.organization_id,
      full_name: parsed.data.fullName,
      role: parsed.data.role,
      is_active: true,
    },
    { onConflict: "id" },
  );

  if (profileError) {
    return {
      error: `The invitation email was sent, but the employee profile could not be saved: ${profileError.message}`,
    };
  }

  const employeeId = `QZ-EMP-${randomUUID().replace(/-/g, "").toUpperCase()}`;
  const { error: employeeInsertError } = await admin.from("employees").insert({
    organization_id: profile.organization_id,
    profile_id: invitation.user.id,
    employee_id: employeeId,
    email: parsed.data.email,
    job_title: parsed.data.jobTitle || null,
    employment_status: "active",
  });

  if (employeeInsertError) {
    return {
      error: `The invitation email was sent, but the employee record could not be saved: ${employeeInsertError.message}`,
    };
  }

  const { error: invitationInsertError } = await admin.from("invitations").upsert(
    {
      organization_id: profile.organization_id,
      email: parsed.data.email,
      role: parsed.data.role,
      invited_by: user.id,
      status: "pending",
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    },
    { onConflict: "organization_id,email" },
  );

  if (invitationInsertError) {
    return {
      error: `The employee was created, but the invitation record could not be saved: ${invitationInsertError.message}`,
    };
  }

  const { error: auditError } = await admin.from("audit_logs").insert({
    organization_id: profile.organization_id,
    actor_profile_id: user.id,
    action: "employee_invited",
    entity_type: "employee",
    entity_id: invitation.user.id,
    metadata: { role: parsed.data.role },
  });

  if (auditError) {
    return {
      error: `The invitation was sent, but the audit record could not be saved: ${auditError.message}`,
    };
  }

  revalidatePath("/employees");
  revalidatePath("/settings/users");
  revalidatePath("/dashboard");

  return { success: `Invitation sent to ${parsed.data.email}.` };
}
