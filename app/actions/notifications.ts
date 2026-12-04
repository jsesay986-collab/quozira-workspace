"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

export async function markWorkspaceNotificationRead(formData: FormData) {
  const notificationId = z.uuid().safeParse(formData.get("notificationId"));
  if (!notificationId.success) {
    throw new Error("The notification ID is invalid.");
  }

  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("workspace_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId.data)
    .eq("recipient_profile_id", user.id)
    .is("read_at", null)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(`The notification could not be marked as read: ${error.message}`);
  }
  if (!data) {
    throw new Error("The notification was not found or has already been read.");
  }

  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}
