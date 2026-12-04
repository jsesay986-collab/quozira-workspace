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

  const { data: employee, error: employeeError } = await supabase
    .from("employees")
    .select("profile_id")
    .eq("organization_id", profile.organization_id)
    .eq("profile_id", parsed.data.employeeProfileId)
    .maybeSingle();

  if (employeeError) {
    return { error: `Could not verify the employee: ${employeeError.message}` };
  }
  if (!employee) {
    return { error: "Choose an employee from your organisation." };
  }

  const { error } = await supabase.from("employee_schedules").insert({
    organization_id: profile.organization_id,
    employee_profile_id: employee.profile_id,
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
