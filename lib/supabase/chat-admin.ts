import "server-only";

import { createClient } from "@supabase/supabase-js";

export function createChatAdminClient() {
  const supabaseUrl =
    process.env.CHAT_SUPABASE_URL ??
    process.env.SUPABASE_URL ??
    process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey =
    process.env.CHAT_SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Chat Supabase server credentials are not configured. Set CHAT_SUPABASE_URL and CHAT_SUPABASE_SERVICE_ROLE_KEY.",
    );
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
    isOnline: Boolean(
      data?.is_online &&
      Number.isFinite(lastSeen) &&
      lastSeen >= Date.now() - 120_000 &&
      lastSeen <= Date.now() + 30_000,
    ),
  };
}

export async function getAnyChatAgentOnlineStatus() {
  const chatSupabase = createChatAdminClient();
  const { data: agents, error: agentsError } = await chatSupabase
    .from("chat_agents")
    .select("user_id")
    .eq("is_active", true)
    .limit(1000);
  if (agentsError) {
    return { isOnline: false, error: agentsError.message };
  }

  const agentIds = (agents ?? []).map((agent) => agent.user_id);
  if (agentIds.length === 0) {
    return { isOnline: false };
  }

  const { data, error } = await chatSupabase
    .from("agent_presence")
    .select("user_id")
    .eq("is_online", true)
    .gte("last_seen", new Date(Date.now() - 120_000).toISOString())
    .lte("last_seen", new Date(Date.now() + 30_000).toISOString())
    .in("user_id", agentIds)
    .limit(1);

  if (error) {
    return { isOnline: false, error: error.message };
  }

  return { isOnline: (data?.length ?? 0) > 0 };
}
