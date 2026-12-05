"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole, requireUser } from "@/lib/auth";

const inviteSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the employee's full name.").max(100),
  email: z.email("Enter a valid email address.").trim().toLowerCase(),
  jobTitle: z.string().trim().max(100).optional(),
  workspaceRole: z.enum(["admin", "manager", "agent"]),
});

const legacyRoleByWorkspaceRole = {
  admin: "administrator",
  manager: "manager",
  agent: "employee",
} as const;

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
    workspaceRole: formData.get("workspaceRole"),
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

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

  const { data: invitation, error: authInviteError } =
    await admin.auth.admin.inviteUserByEmail(parsed.data.email, {
      data: { full_name: parsed.data.fullName },
      redirectTo: new URL("/auth/confirm?next=/update-password", siteUrl).toString(),
    });

  let authUserId = invitation.user?.id;
  let invitationSent = Boolean(authUserId);
  let existingUserConfirmed = false;
  let existingAccountLinked = false;

  if (authInviteError?.code === "email_exists" || authInviteError?.code === "user_already_exists") {
    for (let page = 1; page <= 20 && !authUserId; page += 1) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) {
        return { error: `Could not find the existing sign-in: ${error.message}` };
      }

      const existingUser = data.users.find(
        (candidate) => candidate.email?.trim().toLowerCase() === parsed.data.email,
      );
      if (existingUser) {
        authUserId = existingUser.id;
        existingUserConfirmed = Boolean(existingUser.email_confirmed_at);
        existingAccountLinked = true;
        break;
      }
      if (data.users.length < 1000) break;
    }

    if (!authUserId) {
      return {
        error:
          "This email already has a sign-in, but it could not be matched automatically. Check the email in Supabase Authentication → Users.",
      };
    }
    if (!existingUserConfirmed) {
      const { error: resendError } = await admin.auth.resend({
        type: "signup",
        email: parsed.data.email,
        options: {
          emailRedirectTo: new URL("/auth/confirm?next=/update-password", siteUrl).toString(),
        },
      });
      if (resendError) {
        return { error: `The existing account's confirmation email could not be resent: ${resendError.message}` };
      }
      invitationSent = true;
    } else {
      invitationSent = false;
    }
  } else if (authInviteError) {
    return { error: `Supabase could not send the invitation: ${authInviteError.message}` };
  }

  if (!authUserId) {
    return { error: "Supabase accepted the invitation but returned no user record." };
  }

  const { data: existingProfile, error: existingProfileError } = await admin
    .from("profiles")
    .select("organization_id")
    .eq("id", authUserId)
    .maybeSingle();

  if (existingProfileError) {
    return { error: `Could not verify the existing account: ${existingProfileError.message}` };
  }
  if (
    existingProfile?.organization_id &&
    existingProfile.organization_id !== profile.organization_id
  ) {
    return { error: "This account is already assigned to another organisation and cannot be moved here." };
  }
  if (existingProfile?.organization_id === profile.organization_id) {
    return { error: "This account already belongs to your organisation. Manage its access from User Management." };
  }

  const { error: profileError } = await admin.from("profiles").upsert(
    {
      id: authUserId,
      organization_id: profile.organization_id,
      full_name: parsed.data.fullName,
      role: legacyRoleByWorkspaceRole[parsed.data.workspaceRole],
      is_active: false,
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
    profile_id: authUserId,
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
      role: legacyRoleByWorkspaceRole[parsed.data.workspaceRole],
      invited_by: user.id,
      status: invitationSent || !existingUserConfirmed ? "pending" : "accepted",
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
    action: existingAccountLinked ? "existing_account_added_as_employee" : "employee_invited",
    entity_type: "employee",
    entity_id: authUserId,
    metadata: { workspace_role: parsed.data.workspaceRole },
  });

  if (auditError) {
    return {
      error: `The invitation was sent, but the audit record could not be saved: ${auditError.message}`,
    };
  }

  revalidatePath("/employees");
  revalidatePath("/settings/users");
  revalidatePath("/dashboard");

  return {
    success: existingAccountLinked
      ? invitationSent
        ? `A confirmation email was resent to ${parsed.data.email}. Their access is pending your approval.`
        : `Existing account linked for ${parsed.data.email}. Their access is pending your approval.`
      : `Invitation sent to ${parsed.data.email}. Their access is pending your approval.`,
  };
}

export async function setEmployeeAccess(
  _previousState: { error?: string; success?: string } | null,
  formData: FormData,
) {
  const parsed = z
    .object({
      profileId: z.uuid(),
      active: z.enum(["true", "false"]),
    })
    .safeParse({
      profileId: formData.get("profileId"),
      active: formData.get("active"),
    });

  if (!parsed.success) {
    return { error: "The employee access request is invalid." };
  }

  const { user, profile } = await requireRole(["administrator"]);
  const active = parsed.data.active === "true";

  if (!active && parsed.data.profileId === user.id) {
    return { error: "You cannot deactivate your own administrator account." };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { error: "Employee access controls are not configured on the server." };
  }

  const admin = createAdminClient();
  const { data: target, error } = await admin
    .from("profiles")
    .update({ is_active: active })
    .eq("id", parsed.data.profileId)
    .eq("organization_id", profile.organization_id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: `Employee access could not be updated: ${error.message}` };
  }
  if (!target) {
    return { error: "The employee was not found in your organisation." };
  }

  const { error: auditError } = await admin.from("audit_logs").insert({
    organization_id: profile.organization_id,
    actor_profile_id: user.id,
    action: active ? "employee_access_activated" : "employee_access_deactivated",
    entity_type: "profile",
    entity_id: target.id,
  });

  if (auditError) {
    return { error: `Access changed, but the audit record could not be saved: ${auditError.message}` };
  }

  revalidatePath("/settings/users");
  revalidatePath("/employees");
  return { success: active ? "Employee access activated." : "Employee access deactivated." };
}
