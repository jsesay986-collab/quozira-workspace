"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";

const scheduleSchema = z
  .object({
    employeeProfileId: z.uuid(),
    title: z.string().trim().min(2).max(100),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((value) => new Date(value.endsAt) > new Date(value.startsAt), {
    message: "The shift end must be after its start.",
    path: ["endsAt"],
  });

const scheduleUpdateSchema = scheduleSchema.extend({ scheduleId: z.uuid() });

async function findActiveEmployee(
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>,
  organizationId: string,
  employeeProfileId: string,
) {
  const { data: employee, error } = await supabase
    .from("employees")
    .select("profile_id")
    .eq("organization_id", organizationId)
    .eq("profile_id", employeeProfileId)
    .eq("employment_status", "active")
    .maybeSingle();

  if (error) {
    return { error: `Could not verify the employee: ${error.message}` };
  }
  if (!employee) {
    return { error: "Choose an active employee from your organisation." };
  }

  const { data: employeeProfile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", employee.profile_id)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (profileError) {
    return { error: `Could not verify employee access: ${profileError.message}` };
  }
  if (!employeeProfile || employeeProfile.role !== "employee" || !employeeProfile.is_active) {
    return { error: "The selected employee does not have active workspace access." };
  }

  return { employee: employeeProfile };
}

export async function createEmployeeSchedule(
  _previousState: { error?: string; success?: string } | null,
  formData: FormData,
) {
  const parsed = scheduleSchema.safeParse({
    employeeProfileId: formData.get("employeeProfileId"),
    title: formData.get("title"),
    startsAt: formData.get("startsAt"),
    endsAt: formData.get("endsAt"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the shift details." };
  }

  const { supabase, user, profile } = await requireRole(["administrator", "manager"]);
  if (!profile.organization_id) {
    return { error: "Your account is not assigned to an organisation." };
  }

  const employeeResult = await findActiveEmployee(
    supabase,
    profile.organization_id,
    parsed.data.employeeProfileId,
  );
  if (employeeResult.error || !employeeResult.employee) {
    return { error: employeeResult.error ?? "Choose an active employee." };
  }

  const { error } = await supabase.from("employee_schedules").insert({
    organization_id: profile.organization_id,
    employee_profile_id: employeeResult.employee.id,
    title: parsed.data.title,
    starts_at: parsed.data.startsAt,
    ends_at: parsed.data.endsAt,
    notes: parsed.data.notes || null,
    created_by: user.id,
  });

  if (error) {
    return { error: `The shift could not be saved: ${error.message}` };
  }

  revalidatePath("/schedule");
  revalidatePath("/dashboard");
  return { success: "Shift added to the employee schedule." };
}

export async function updateEmployeeSchedule(
  _previousState: { error?: string; success?: string } | null,
  formData: FormData,
) {
  const parsed = scheduleUpdateSchema.safeParse({
    scheduleId: formData.get("scheduleId"),
    employeeProfileId: formData.get("employeeProfileId"),
    title: formData.get("title"),
    startsAt: formData.get("startsAt"),
    endsAt: formData.get("endsAt"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the shift details." };
  }

  const { supabase, profile } = await requireRole(["administrator", "manager"]);
  if (!profile.organization_id) {
    return { error: "Your account is not assigned to an organisation." };
  }

  const employeeResult = await findActiveEmployee(
    supabase,
    profile.organization_id,
    parsed.data.employeeProfileId,
  );
  if (employeeResult.error || !employeeResult.employee) {
    return { error: employeeResult.error ?? "Choose an active employee." };
  }

  const { data, error } = await supabase
    .from("employee_schedules")
    .update({
      employee_profile_id: employeeResult.employee.id,
      title: parsed.data.title,
      starts_at: parsed.data.startsAt,
      ends_at: parsed.data.endsAt,
      notes: parsed.data.notes || null,
    })
    .eq("id", parsed.data.scheduleId)
    .eq("organization_id", profile.organization_id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: `The shift could not be updated: ${error.message}` };
  }
  if (!data) {
    return { error: "This shift was not found or is no longer available." };
  }

  revalidatePath("/schedule");
  revalidatePath("/dashboard");
  return { success: "Shift updated and visible on the employee schedule." };
}

export async function deleteEmployeeSchedule(formData: FormData) {
  const scheduleId = z.uuid().safeParse(formData.get("scheduleId"));
  if (!scheduleId.success) {
    throw new Error("The shift ID is invalid.");
  }

  const { supabase, profile } = await requireRole(["administrator", "manager"]);
  if (!profile.organization_id) {
    throw new Error("Your account is not assigned to an organisation.");
  }

  const { data, error } = await supabase
    .from("employee_schedules")
    .delete()
    .eq("id", scheduleId.data)
    .eq("organization_id", profile.organization_id)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(`The shift could not be removed: ${error.message}`);
  }
  if (!data) {
    throw new Error("This shift was not found or is no longer available.");
  }

  revalidatePath("/schedule");
  revalidatePath("/dashboard");
}
