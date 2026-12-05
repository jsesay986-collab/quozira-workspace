"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createChatAdminClient } from "@/lib/supabase/chat-admin";
import { requireRole } from "@/lib/auth";

export type ChatAgentToggleState = { error?: string; success?: string } | null;

export async function setChatAgentAccess(
  _previousState: ChatAgentToggleState,
  formData: FormData,
): Promise<ChatAgentToggleState> {
  const parsed = z
    .object({
      profileId: z.uuid(),
      displayName: z.string().trim().max(80).optional(),
      isAgent: z.enum(["true", "false"]),
    })
    .safeParse({
      profileId: formData.get("profileId"),
      displayName: formData.get("displayName") ?? undefined,
      isAgent: formData.get("isAgent"),
    });

  if (!parsed.success) {
    return { error: "The chat agent request is invalid." };
  }

  const { profile } = await requireRole(["administrator"]);
  const isAgent = parsed.data.isAgent === "true";

  const chatSupabase = createChatAdminClient();
  if (isAgent) {
    const { error } = await chatSupabase.from("chat_agents").upsert(
      {
        user_id: parsed.data.profileId,
        display_name: parsed.data.displayName || "",
        is_active: true,
      },
      { onConflict: "user_id" },
    );
    if (error) {
      return { error: `The chat agent could not be activated: ${error.message}` };
    }
  } else {
    const { error } = await chatSupabase
      .from("chat_agents")
      .update({ is_active: false })
      .eq("user_id", parsed.data.profileId);
    if (error) {
      return { error: `The chat agent could not be deactivated: ${error.message}` };
    }
  }

  revalidatePath("/settings/users");
  revalidatePath("/chat-inbox");
  return {
    success: isAgent
      ? "Chat agent activated. They can now go online in the Chat Inbox."
      : "Chat agent deactivated.",
  };
}
