"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Inbox,
  PhoneOff,
  RotateCcw,
  Send,
  UserCheck,
} from "lucide-react";
import {
  refreshChatAgentPresence,
  setChatAgentPresence,
} from "@/app/actions/chat-inbox";
import { createClient } from "@/lib/supabase/client";

type ChatStatus = "ai_handling" | "waiting_human" | "human_handling" | "closed";
type ChatFilter = "needs" | "mine" | "ai" | "closed";
type SenderType = "customer" | "ai" | "agent" | "system";

interface ChatAgent {
  user_id: string;
  display_name: string | null;
  is_active: boolean;
}

interface Conversation {
  id: string;
  customer_name: string | null;
  customer_email: string | null;
  language: "en" | "fr" | "de" | "es";
  status: ChatStatus;
  assigned_agent_id: string | null;
  source_page: string | null;
  created_at: string;
  last_message_at: string | null;
}

interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_type: SenderType;
  sender_agent_id: string | null;
  content: string;
  created_at: string;
}

interface HandoverRequest {
  id: string;
  conversation_id: string;
  status: "pending" | "accepted" | "resolved" | "cancelled";
}

function conversationFilter(
  conversation: Conversation,
  userId: string,
  pendingConversationIds: Set<string>,
): ChatFilter | null {
  if (conversation.status === "waiting_human" || pendingConversationIds.has(conversation.id)) {
    return "needs";
  }
  if (conversation.status === "human_handling" && conversation.assigned_agent_id === userId) {
    return "mine";
  }
  if (conversation.status === "ai_handling") return "ai";
  if (conversation.status === "closed") return "closed";
  return null;
}

const filters: Array<{ id: ChatFilter; label: string }> = [
  { id: "needs", label: "Needs a person" },
  { id: "mine", label: "Mine" },
  { id: "ai", label: "AI" },
  { id: "closed", label: "Closed" },
];

function formatRelativeTime(value: string | null) {
  if (!value) return "No activity";
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) return "Unknown";
  const seconds = Math.round((timestamp - Date.now()) / 1000);
  const divisions: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["week", 604_800],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  for (const [unit, secondsPerUnit] of divisions) {
    if (Math.abs(seconds) >= secondsPerUnit) {
      return new Intl.RelativeTimeFormat("en", { numeric: "always" }).format(
        Math.round(seconds / secondsPerUnit),
        unit,
      );
    }
  }
  return "Just now";
}

function introduction(language: Conversation["language"], name: string) {
  if (language === "fr") return `Bonjour, je suis ${name} de Quozira. Comment puis-je vous aider ?`;
  if (language === "de") return `Hallo, ich bin ${name} von Quozira. Wie kann ich Ihnen helfen?`;
  if (language === "es") return `Hola, soy ${name} de Quozira. ¿Cómo puedo ayudarte?`;
  return `Hi, I'm ${name} from Quozira. How can I help you?`;
}

export function ChatInbox({
  userId,
  fallbackDisplayName,
  initialConversationId,
}: {
  userId: string;
  fallbackDisplayName: string;
  initialConversationId: string | null;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [agent, setAgent] = useState<ChatAgent | null>(null);
  const [agentCheckComplete, setAgentCheckComplete] = useState(false);
  const [agentCheckError, setAgentCheckError] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [handoverRequests, setHandoverRequests] = useState<HandoverRequest[]>([]);
  const [agentNames, setAgentNames] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<ChatFilter>("needs");
  const [selectedId, setSelectedId] = useState<string | null>(initialConversationId);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionPending, setActionPending] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [presencePending, setPresencePending] = useState(false);
  const [reply, setReply] = useState("");
  const onlineRef = useRef(false);
  const messageEndRef = useRef<HTMLDivElement>(null);

  const displayName = agent?.display_name?.trim() || fallbackDisplayName;

  const loadChat = useCallback(async () => {
    setLoadError("");
    const conversationsResult = await supabase
      .from("chat_conversations")
      .select("id, customer_name, customer_email, language, status, assigned_agent_id, source_page, created_at, last_message_at")
      .order("last_message_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(500);

    if (conversationsResult.error) {
      setLoadError(`Chat conversations could not be loaded: ${conversationsResult.error.message}`);
      return;
    }

    const conversationRows = (conversationsResult.data ?? []) as Conversation[];
    setConversations(conversationRows);

    const handoversResult = await supabase
      .from("chat_handover_requests")
      .select("id, conversation_id, status")
      .eq("status", "pending")
      .order("requested_at", { ascending: false })
      .limit(500);

    if (handoversResult.error) {
      setLoadError(`Handover requests could not be loaded: ${handoversResult.error.message}`);
      return;
    }
    const handoverRows = (handoversResult.data ?? []) as HandoverRequest[];
    setHandoverRequests(handoverRows);
    const pendingIds = new Set(handoverRows.map((request) => request.conversation_id));
    const linkedConversation = conversationRows.find(
      (conversation) => conversation.id === initialConversationId,
    );
    if (linkedConversation) {
      const linkedFilter = conversationFilter(linkedConversation, userId, pendingIds);
      if (linkedFilter) {
        setFilter(linkedFilter);
        setSelectedId(linkedConversation.id);
      } else {
        setSelectedId(null);
      }
    } else {
      const visibleConversations = conversationRows.filter(
        (conversation) => conversationFilter(conversation, userId, pendingIds) === filter,
      );
      setSelectedId((current) =>
        current && visibleConversations.some((conversation) => conversation.id === current)
          ? current
          : visibleConversations[0]?.id ?? null,
      );
    }

    const conversationIds = conversationRows.map((conversation) => conversation.id);
    if (conversationIds.length === 0) {
      setMessages([]);
      setSelectedId(null);
      return;
    }

    const previewResult = await supabase
      .from("chat_messages")
      .select("id, conversation_id, sender_type, sender_agent_id, content, created_at")
      .in("conversation_id", conversationIds)
      .order("created_at", { ascending: false })
      .limit(1000);

    if (previewResult.error) {
      setLoadError(`Chat messages could not be loaded: ${previewResult.error.message}`);
      return;
    }

    const previewRows = (previewResult.data ?? []) as ChatMessage[];
    const selectedConversationRows: ChatMessage[] = [];
    if (selectedId) {
      const pageSize = 1000;
      for (let offset = 0; ; offset += pageSize) {
        const historyResult = await supabase
          .from("chat_messages")
          .select("id, conversation_id, sender_type, sender_agent_id, content, created_at")
          .eq("conversation_id", selectedId)
          .order("created_at", { ascending: true })
          .range(offset, offset + pageSize - 1);

        if (historyResult.error) {
          setLoadError(`The conversation history could not be loaded: ${historyResult.error.message}`);
          return;
        }

        const pageRows = (historyResult.data ?? []) as ChatMessage[];
        selectedConversationRows.push(...pageRows);
        if (pageRows.length < pageSize) break;
      }
    }

    const messageRows =
      selectedId
        ? [
            ...previewRows.filter((message) => message.conversation_id !== selectedId),
            ...selectedConversationRows,
          ]
        : previewRows;
    setMessages(messageRows);

    const agentIds = Array.from(
      new Set(messageRows.map((message) => message.sender_agent_id).filter((id): id is string => Boolean(id))),
    );
    if (agentIds.length > 0) {
      const namesResult = await supabase
        .from("chat_agents")
        .select("user_id, display_name")
        .in("user_id", agentIds);
      if (!namesResult.error) {
        const names: Record<string, string> = {};
        for (const nameRow of namesResult.data ?? []) {
          names[nameRow.user_id] = nameRow.display_name?.trim() || "Quozira Agent";
        }
        setAgentNames(names);
      }
    }
  }, [filter, initialConversationId, selectedId, supabase, userId]);

  useEffect(() => {
    let active = true;
    async function checkAgent() {
      setAgentCheckComplete(false);
      setAgentCheckError("");
      const { data, error } = await supabase
        .from("chat_agents")
        .select("user_id, display_name, is_active")
        .eq("user_id", userId)
        .maybeSingle();
      if (!active) return;
      if (error) {
        setAgentCheckError(`Chat agent access could not be checked: ${error.message}`);
        setAgentCheckComplete(true);
        return;
      }
      if (!data || !data.is_active) {
        setAgent(null);
        setAgentCheckComplete(true);
        return;
      }
      setAgent(data as ChatAgent);
      let presence: Awaited<ReturnType<typeof refreshChatAgentPresence>>;
      try {
        presence = await refreshChatAgentPresence();
      } catch (error) {
        setAgentCheckError(
          `Chat availability could not be checked: ${error instanceof Error ? error.message : "Please try again."}`,
        );
        setAgentCheckComplete(true);
        return;
      }
      if (!active) return;
      if (presence.error) {
        setActionError(presence.error);
      }
      const online = presence.isOnline;
      onlineRef.current = online;
      setIsOnline(online);
      setAgentCheckComplete(true);
    }
    void checkAgent();
    return () => {
      active = false;
    };
  }, [supabase, userId]);

  useEffect(() => {
    if (!agentCheckComplete || !agent?.is_active) return;
    const timer = window.setTimeout(() => void loadChat(), 0);
    return () => window.clearTimeout(timer);
  }, [agent?.is_active, agentCheckComplete, loadChat]);

  useEffect(() => {
    if (!agentCheckComplete || !agent?.is_active) return;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const refreshSoon = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => void loadChat(), 200);
    };
    const channel = supabase
      .channel(`chat-inbox:${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_conversations" }, refreshSoon)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages" }, refreshSoon)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_handover_requests" }, refreshSoon)
      .subscribe();
    const pollingTimer = window.setInterval(() => void loadChat(), 10_000);
    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      window.clearInterval(pollingTimer);
      void supabase.removeChannel(channel);
    };
  }, [agent?.is_active, loadChat, supabase, userId, agentCheckComplete]);

  useEffect(() => {
    const setOfflineOnExit = () => {
      if (onlineRef.current) {
        onlineRef.current = false;
        void setChatAgentPresence(false);
      }
    };
    window.addEventListener("pagehide", setOfflineOnExit);
    return () => {
      window.removeEventListener("pagehide", setOfflineOnExit);
      setOfflineOnExit();
    };
  }, [supabase]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedId, messages]);

  const pendingConversationIds = useMemo(
    () => new Set(handoverRequests.map((request) => request.conversation_id)),
    [handoverRequests],
  );

  const needsPersonCount = useMemo(
    () =>
      conversations.filter(
        (conversation) =>
          conversation.status === "waiting_human" || pendingConversationIds.has(conversation.id),
      ).length,
    [conversations, pendingConversationIds],
  );

  const filteredConversations = useMemo(() => {
    return conversations
      .filter((conversation) =>
        conversationFilter(conversation, userId, pendingConversationIds) === filter,
      )
      .sort((a, b) =>
        new Date(b.last_message_at ?? b.created_at).getTime() -
        new Date(a.last_message_at ?? a.created_at).getTime(),
      );
  }, [conversations, filter, pendingConversationIds, userId]);

  const selectedConversation =
    filteredConversations.find((conversation) => conversation.id === selectedId) ?? null;

  const selectedMessages = useMemo(
    () =>
      messages
        .filter((message) => message.conversation_id === selectedId)
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()),
    [messages, selectedId],
  );

  const chooseFilter = (nextFilter: ChatFilter) => {
    setFilter(nextFilter);
    const nextConversations = conversations.filter(
      (conversation) =>
        conversationFilter(conversation, userId, pendingConversationIds) === nextFilter,
    );
    setSelectedId(nextConversations[0]?.id ?? null);
  };

  const togglePresence = async () => {
    setActionError("");
    setPresencePending(true);
    try {
      if (isOnline) {
        const result = await setChatAgentPresence(false);
        if (result.error) {
          setActionError(result.error);
          return;
        }
        onlineRef.current = false;
        setIsOnline(false);
        return;
      }
      const result = await setChatAgentPresence(true);
      if (result.error) {
        setActionError(result.error);
        return;
      }
      onlineRef.current = true;
      setIsOnline(true);
    } catch (error) {
      setActionError(`Your chat availability could not be changed: ${error instanceof Error ? error.message : "Please try again."}`);
    } finally {
      setPresencePending(false);
    }
  };

  useEffect(() => {
    if (!isOnline) return;
    const heartbeat = window.setInterval(async () => {
      try {
        const result = await refreshChatAgentPresence();
        if (result.error) {
          setActionError(result.error);
        } else {
          onlineRef.current = result.isOnline;
          setIsOnline(result.isOnline);
          if (!result.isOnline) {
            setActionError("Your chat availability expired. Switch Online to resume receiving chats.");
          }
        }
      } catch (error) {
        setActionError(
          `Your online status could not be refreshed: ${error instanceof Error ? error.message : "Please check your connection."}`,
        );
      }
    }, 30_000);
    return () => window.clearInterval(heartbeat);
  }, [isOnline]);

  const takeOver = async () => {
    if (!selectedConversation) return;
    setActionPending(true);
    setActionError("");
    const timestamp = new Date().toISOString();
    const conversationUpdate = await supabase
      .from("chat_conversations")
      .update({
        status: "human_handling",
        assigned_agent_id: userId,
      })
      .eq("id", selectedConversation.id)
      .select("id")
      .maybeSingle();
    if (conversationUpdate.error) {
      setActionError(`The conversation could not be taken over: ${conversationUpdate.error.message}`);
      setActionPending(false);
      return;
    }

    const handoverUpdate = await supabase
      .from("chat_handover_requests")
      .update({ status: "accepted", handled_by: userId, handled_at: timestamp })
      .eq("conversation_id", selectedConversation.id)
      .eq("status", "pending");
    if (handoverUpdate.error) {
      setActionError(`The takeover was saved, but the handover request could not be updated: ${handoverUpdate.error.message}`);
    }

    const intro = introduction(selectedConversation.language, displayName);
    const messageResult = await supabase.from("chat_messages").insert({
      conversation_id: selectedConversation.id,
      sender_type: "agent",
      sender_agent_id: userId,
      content: intro,
    });
    if (messageResult.error) {
      setActionError(`The takeover was saved, but the introduction could not be sent: ${messageResult.error.message}`);
    } else {
      await supabase
        .from("chat_conversations")
        .update({ last_message_at: timestamp })
        .eq("id", selectedConversation.id);
    }
    await loadChat();
    setActionPending(false);
  };

  const sendReply = async () => {
    if (!selectedConversation) return;
    const content = reply.trim();
    if (!content) return;
    setActionPending(true);
    setActionError("");
    const timestamp = new Date().toISOString();

    if (
      selectedConversation.status === "waiting_human" ||
      (selectedConversation.status === "human_handling" && selectedConversation.assigned_agent_id !== userId)
    ) {
      const takeover = await supabase
        .from("chat_conversations")
        .update({
          status: "human_handling",
          assigned_agent_id: userId,
          last_message_at: timestamp,
        })
        .eq("id", selectedConversation.id)
        .select("id")
        .maybeSingle();
      if (takeover.error) {
        setActionError(`The conversation could not be taken over: ${takeover.error.message}`);
        setActionPending(false);
        return;
      }
      await supabase
        .from("chat_handover_requests")
        .update({ status: "accepted", handled_by: userId, handled_at: timestamp })
        .eq("conversation_id", selectedConversation.id)
        .eq("status", "pending");
    }

    const messageResult = await supabase.from("chat_messages").insert({
      conversation_id: selectedConversation.id,
      sender_type: "agent",
      sender_agent_id: userId,
      content,
    });
    if (messageResult.error) {
      setActionError(`The reply could not be sent: ${messageResult.error.message}`);
      setActionPending(false);
      return;
    }

    const timestampResult = await supabase
      .from("chat_conversations")
      .update({ last_message_at: timestamp })
      .eq("id", selectedConversation.id);
    if (timestampResult.error) {
      setActionError(`The reply was sent, but the activity time could not be updated: ${timestampResult.error.message}`);
    }
    setReply("");
    await loadChat();
    setActionPending(false);
  };

  const handBackToAi = async () => {
    if (!selectedConversation) return;
    setActionPending(true);
    setActionError("");
    const { error } = await supabase
      .from("chat_conversations")
      .update({ status: "ai_handling", assigned_agent_id: null })
      .eq("id", selectedConversation.id);
    if (error) setActionError(`The conversation could not be handed back to AI: ${error.message}`);
    await loadChat();
    setActionPending(false);
  };

  const closeConversation = async () => {
    if (!selectedConversation) return;
    setActionPending(true);
    setActionError("");
    const timestamp = new Date().toISOString();
    const updateResult = await supabase
      .from("chat_conversations")
      .update({ status: "closed" })
      .eq("id", selectedConversation.id);
    if (updateResult.error) {
      setActionError(`The conversation could not be closed: ${updateResult.error.message}`);
      setActionPending(false);
      return;
    }
    await supabase
      .from("chat_handover_requests")
      .update({ status: "resolved", handled_by: userId, handled_at: timestamp })
      .eq("conversation_id", selectedConversation.id)
      .eq("status", "pending");
    await loadChat();
    setActionPending(false);
  };

  if (!agentCheckComplete) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Checking chat agent access...
      </div>
    );
  }

  if (agentCheckError) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        {agentCheckError}
      </div>
    );
  }

  if (!agent) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <PhoneOff className="mx-auto text-slate-400" size={30} />
        <h1 className="mt-3 text-xl font-bold text-slate-900">You are not set up as a chat agent</h1>
        <p className="mt-2 text-sm text-slate-600">
          Ask an administrator to activate a row for your account in the chat_agents table.
        </p>
      </section>
    );
  }

  const canReply =
    selectedConversation?.status === "waiting_human" ||
    (selectedConversation?.status === "human_handling" &&
      selectedConversation.assigned_agent_id === userId);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#1e3a5f]">Customer support</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Inbox <span className="text-slate-500">({needsPersonCount} need a person)</span>
          </h1>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={isOnline}
          onClick={() => void togglePresence()}
          disabled={presencePending}
          className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-white ${
            isOnline ? "bg-emerald-700 hover:bg-emerald-800" : "bg-[#1e3a5f] hover:bg-[#152b47]"
          }`}
        >
          <span className={`h-2.5 w-2.5 rounded-full ${isOnline ? "bg-emerald-200" : "bg-slate-300"}`} />
          {presencePending ? "Updating..." : isOnline ? "Online" : "Offline"}
        </button>
      </div>

      {loadError && (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {loadError}
        </p>
      )}
      {actionError && (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {actionError}
        </p>
      )}

      <div className="mb-4 flex flex-wrap gap-2" aria-label="Conversation filters">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => chooseFilter(item.id)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
              filter === item.id
                ? "bg-[#1e3a5f] text-white"
                : "bg-white text-slate-700 ring-1 ring-slate-200"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <section className="grid min-h-[70vh] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="border-b border-slate-200 md:border-b-0 md:border-r">
          {filteredConversations.length === 0 ? (
            <div className="flex min-h-48 flex-col items-center justify-center px-5 text-center">
              <Inbox className="text-slate-400" size={26} />
              <p className="mt-3 font-semibold text-slate-900">No conversations</p>
              <p className="mt-1 text-sm text-slate-500">This filter has nothing to show.</p>
            </div>
          ) : (
            <div className="max-h-[32vh] divide-y divide-slate-100 overflow-y-auto md:max-h-[70vh]">
              {filteredConversations.map((conversation) => {
                const latestMessage = messages
                  .filter((message) => message.conversation_id === conversation.id)
                  .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
                const needsPerson =
                  conversation.status === "waiting_human" ||
                  pendingConversationIds.has(conversation.id);
                const name =
                  conversation.customer_name?.trim() ||
                  conversation.customer_email?.trim() ||
                  "Visitor";
                return (
                  <button
                    key={conversation.id}
                    type="button"
                    onClick={() => setSelectedId(conversation.id)}
                    className={`w-full px-4 py-3 text-left transition ${
                      selectedId === conversation.id
                        ? "bg-[#edf4ff]"
                        : needsPerson
                          ? "bg-amber-50 hover:bg-amber-100"
                          : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate font-semibold text-slate-900">{name}</p>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                        {conversation.language}
                      </span>
                    </div>
                    {needsPerson && (
                      <p className="mt-1 text-xs font-bold text-amber-800">Needs a person</p>
                    )}
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                      {latestMessage?.content || "No messages yet"}
                    </p>
                    <time
                      className="mt-1 block text-[11px] text-slate-500"
                      dateTime={conversation.last_message_at ?? conversation.created_at}
                    >
                      {formatRelativeTime(conversation.last_message_at ?? conversation.created_at)}
                    </time>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <div className="flex min-h-[520px] min-w-0 flex-col">
          {!selectedConversation ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <Inbox className="text-slate-400" size={30} />
              <p className="mt-3 font-semibold text-slate-900">Choose a conversation</p>
            </div>
          ) : (
            <>
              <header className="border-b border-slate-200 px-4 py-3 md:px-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-bold text-slate-900">
                      {selectedConversation.customer_name?.trim() ||
                        selectedConversation.customer_email?.trim() ||
                        "Visitor"}
                    </h2>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                      {selectedConversation.customer_email && <span>{selectedConversation.customer_email}</span>}
                      <span className="uppercase">{selectedConversation.language}</span>
                      {selectedConversation.source_page && <span>Page: {selectedConversation.source_page}</span>}
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    {selectedConversation.status !== "closed" &&
                      (selectedConversation.status !== "human_handling" ||
                        selectedConversation.assigned_agent_id !== userId) && (
                        <button
                          type="button"
                          disabled={actionPending}
                          onClick={() => void takeOver()}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1e3a5f] px-3 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          <UserCheck size={15} />
                          Take over
                        </button>
                      )}
                    {selectedConversation.status !== "ai_handling" && (
                      <button
                        type="button"
                        disabled={actionPending}
                        onClick={() => void handBackToAi()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 disabled:opacity-50"
                      >
                        <RotateCcw size={15} />
                        Hand back to AI
                      </button>
                    )}
                    {selectedConversation.status !== "closed" && (
                      <button
                        type="button"
                        disabled={actionPending}
                        onClick={() => void closeConversation()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-700 px-3 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        <CheckCircle2 size={15} />
                        Close
                      </button>
                    )}
                  </div>
                </div>
              </header>

              <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 md:p-5">
                {selectedMessages.length === 0 ? (
                  <p className="py-12 text-center text-sm text-slate-500">There are no messages yet.</p>
                ) : (
                  selectedMessages.map((message) => {
                    const isAgent = message.sender_type === "agent";
                    const isSystem = message.sender_type === "system";
                    const isAi = message.sender_type === "ai";
                    const label = isSystem
                      ? "System"
                      : isAi
                        ? "Ben"
                        : isAgent
                          ? agentNames[message.sender_agent_id ?? ""] || displayName
                          : "Customer";
                    return (
                      <div
                        key={message.id}
                        className={`flex ${isSystem ? "justify-center" : isAgent ? "justify-end" : "justify-start"}`}
                      >
                        <article
                          className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm ${
                            isSystem
                              ? "bg-slate-200 text-slate-700"
                              : isAgent
                                ? "rounded-br-sm bg-[#1e3a5f] text-white"
                                : isAi
                                  ? "rounded-bl-sm border border-[#b8ded8] bg-[#edf8f6] text-slate-800"
                                  : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
                          }`}
                        >
                          <p className="mb-1 text-xs font-semibold opacity-75">{label}</p>
                          <p>{message.content}</p>
                          <time className="mt-2 block text-right text-[10px] opacity-70" dateTime={message.created_at}>
                            {new Date(message.created_at).toLocaleString()}
                          </time>
                        </article>
                      </div>
                    );
                  })
                )}
                <div ref={messageEndRef} />
              </div>

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void sendReply();
                }}
                className="border-t border-slate-200 bg-white p-3 md:p-4"
              >
                <textarea
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      if (!actionPending) void sendReply();
                    }
                  }}
                  rows={3}
                  maxLength={4000}
                  disabled={!canReply || actionPending}
                  placeholder={
                    canReply
                      ? "Write a reply..."
                      : "Take over this conversation before replying."
                  }
                  className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#1e3a5f] disabled:bg-slate-100"
                />
                <div className="mt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={!canReply || actionPending || !reply.trim()}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#1e3a5f] px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send size={16} />
                    {actionPending ? "Sending..." : "Send reply"}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
