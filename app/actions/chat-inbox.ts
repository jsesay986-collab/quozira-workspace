"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createChatAdminClient } from "@/lib/supabase/chat-admin";

const replySchema = z.object({
  conversationId: z.uuid(),
  content: z.string().trim().min(1, "Write a message before sending.").max(4000),
});

const conversationStatusSchema = z.enum(["human_handling", "ai_handling", "closed"]);

function presenceErrorMessage(message: string, action: string) {
  if (/agent_presence.*(schema cache|does not exist|not found)/i.test(message)) {
    return "Chat availability is not set up in the chat database. Run supabase/chat_agent_presence_setup.sql in the Supabase project that contains the website chat tables, then try again.";
  }
  return `${action}: ${message}`;
}

export type ChatReplyState = { error?: string; success?: string } | null;

export async function replyToChatConversation(
  _previousState: ChatReplyState,
  formData: FormData,
): Promise<ChatReplyState> {
  const parsed = replySchema.safeParse({
    conversationId: formData.get("conversationId"),
    content: formData.get("content"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your reply and try again." };
  }

  await requireUser();
  const chatSupabase = createChatAdminClient();
  const { data: conversation, error: conversationError } = await chatSupabase
    .from("chat_conversations")
    .select("id, status")
    .eq("id", parsed.data.conversationId)
    .maybeSingle();

  if (conversationError) {
    return { error: `The conversation could not be loaded: ${conversationError.message}` };
  }
  if (!conversation) {
    return { error: "This conversation was not found." };
  }
  if (conversation.status !== "human_handling") {
    return { error: "Take over the conversation before replying." };
  }

  const timestamp = new Date().toISOString();
  const { error: messageError } = await chatSupabase.from("chat_messages").insert({
    conversation_id: parsed.data.conversationId,
    sender_type: "agent",
    content: parsed.data.content,
  });

  if (messageError) {
    return { error: `Your reply could not be saved: ${messageError.message}` };
  }

  const { error: timestampError } = await chatSupabase
    .from("chat_conversations")
    .update({ last_message_at: timestamp })
    .eq("id", parsed.data.conversationId);

  if (timestampError) {
    return { error: `The reply was saved, but the conversation time could not be updated: ${timestampError.message}` };
  }

  revalidatePath("/chat-inbox");
  revalidatePath(`/chat-inbox/${parsed.data.conversationId}`);
  return { success: "Reply sent." };
}

export async function updateChatConversationStatus(status: string, formData: FormData) {
  const parsedStatus = conversationStatusSchema.safeParse(status);
  const parsedId = z.uuid().safeParse(formData.get("conversationId"));
  if (!parsedStatus.success || !parsedId.success) {
    throw new Error("The requested conversation update is invalid.");
  }

  await requireUser();
  const chatSupabase = createChatAdminClient();
  const { data, error } = await chatSupabase
    .from("chat_conversations")
    .update({ status: parsedStatus.data })
    .eq("id", parsedId.data)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(`The conversation status could not be updated: ${error.message}`);
  }
  if (!data) {
    throw new Error("This conversation was not found.");
  }

  revalidatePath("/chat-inbox");
  revalidatePath(`/chat-inbox/${parsedId.data}`);
}

export async function setChatAgentPresence(isOnline: boolean) {
  const parsed = z.boolean().safeParse(isOnline);
  if (!parsed.success) {
    return { isOnline: false, error: "The online status is invalid." };
  }

  const { user } = await requireUser();
  const chatSupabase = createChatAdminClient();
  const { data: agent, error: agentError } = await chatSupabase
    .from("chat_agents")
    .select("is_active")
    .eq("user_id", user.id)
    .maybeSingle();
  if (agentError) {
    return { isOnline: false, error: `Your chat-agent access could not be checked: ${agentError.message}` };
  }
  if (!agent?.is_active) {
    return { isOnline: false, error: "Your account is not active as a chat agent." };
  }

  const { error } = await chatSupabase.from("agent_presence").upsert(
    {
      user_id: user.id,
      is_online: parsed.data,
      last_seen: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (error) {
    return {
      isOnline: false,
      error: presenceErrorMessage(error.message, "Your online status could not be saved"),
    };
  }

  revalidatePath("/chat-inbox");
  return { isOnline: parsed.data };
}

export async function refreshChatAgentPresence() {
  const { user } = await requireUser();
  const chatSupabase = createChatAdminClient();
  const { data: agent, error: agentError } = await chatSupabase
    .from("chat_agents")
    .select("is_active")
    .eq("user_id", user.id)
    .maybeSingle();
  if (agentError) {
    return { isOnline: false, error: `Your chat-agent access could not be checked: ${agentError.message}` };
  }
  if (!agent?.is_active) {
    return { isOnline: false, error: "Your account is not active as a chat agent." };
  }

  const { data: presence, error: presenceError } = await chatSupabase
    .from("agent_presence")
    .select("is_online, last_seen")
    .eq("user_id", user.id)
    .maybeSingle();

  if (presenceError) {
    return {
      isOnline: false,
      error: presenceErrorMessage(presenceError.message, "Your online status could not be checked"),
    };
  }
  if (!presence?.is_online) {
    return { isOnline: false };
  }

  const lastSeenAt = Date.parse(presence.last_seen);
  if (!Number.isFinite(lastSeenAt) || Date.now() - lastSeenAt > 120_000 || lastSeenAt > Date.now() + 30_000) {
    const { error } = await chatSupabase
      .from("agent_presence")
      .update({ is_online: false })
      .eq("user_id", user.id)
      .eq("is_online", true);
    if (error) {
      return { isOnline: false, error: `Your expired online status could not be cleared: ${error.message}` };
    }
    return { isOnline: false };
  }

  const { error } = await chatSupabase
    .from("agent_presence")
    .update({ last_seen: new Date().toISOString() })
    .eq("user_id", user.id)
    .eq("is_online", true);

  if (error) {
    return { isOnline: true, error: `Your online check-in could not be saved: ${error.message}` };
  }
  return { isOnline: true };
}
