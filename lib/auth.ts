import { redirect } from "next/navigation";
import { createClient as createServerSupabase } from "@/lib/supabase/server";

export type WorkspaceRole = "administrator" | "manager" | "supervisor" | "employee";

export function isWorkspaceRole(value: string): value is WorkspaceRole {
  return ["administrator", "manager", "supervisor", "employee"].includes(value);
}

export async function requireUser() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, organization_id, full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.organization_id || !profile.is_active) {
    redirect("/provisioning-required");
  }

  return { supabase, user, profile };
}

export async function requireRole(roles: readonly WorkspaceRole[]) {
  const context = await requireUser();
  const role = context.profile.role;

  if (!isWorkspaceRole(role) || !roles.includes(role)) {
    redirect("/dashboard");
  }

  return context;
}
