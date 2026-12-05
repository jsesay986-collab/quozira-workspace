import "server-only";

import { createClient } from "@supabase/supabase-js";

export function createChatAdminClient() {
  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Chat Supabase server credentials are not configured.");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function getChatAgentOnlineStatus(userId: string) {
  const chatSupabase = createChatAdminClient();
  const { data, error } = await chatSupabase
    .from("agent_presence")
    .select("is_online, last_seen")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    return { isOnline: false, error: error.message };
  }

  const lastSeen = data?.last_seen ? Date.parse(data.last_seen) : 0;
  return {
    isOnline: Boolean(data?.is_online && lastSeen >= Date.now() - 90_000),
  };
}
