"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { Headphones, MessageCircle, Send, UserRound, X } from "lucide-react";

type SenderType = "customer" | "agent" | "ai" | "system";

interface ChatMessage {
  id: string;
  sender_type: SenderType;
  content: string;
  created_at: string;
}

const STORAGE_KEY = "quozira-visitor-token";
const CONVERSATION_KEY = "quozira-conversation-id";

function getVisitorToken() {
  let token = localStorage.getItem(STORAGE_KEY);
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem(STORAGE_KEY, token);
  }
  return token;
}

function timeLabel(value: string) {
  return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function ChatWidget({ supabaseUrl, supabaseKey }: { supabaseUrl: string; supabaseKey: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<"form" | "chat">("form");
  const [agentOnline, setAgentOnline] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [firstMessage, setFirstMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const visitorClient = useMemo(() => {
    const token = typeof window === "undefined" ? "" : getVisitorToken();
    return createClient(supabaseUrl, supabaseKey, {
      global: { headers: { "x-visitor-token": token } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }, [supabaseKey, supabaseUrl]);

  const loadMessages = useCallback(
    async (id: string) => {
      const { data, error: loadError } = await visitorClient
        .from("chat_messages")
        .select("id, sender_type, content, created_at")
        .eq("conversation_id", id)
        .order("created_at", { ascending: true });
      if (!loadError && data) {
        setMessages(data as ChatMessage[]);
      }
    },
    [visitorClient],
  );

  useEffect(() => {
    if (!isOpen || !conversationId) return;
    const refresh = () => void loadMessages(conversationId);
    const firstRefresh = window.setTimeout(refresh, 0);
    const timer = window.setInterval(refresh, 5000);
    return () => {
      window.clearTimeout(firstRefresh);
      window.clearInterval(timer);
    };
  }, [conversationId, isOpen, loadMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages, isOpen]);

  const startChat = async () => {
    setError("");
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = firstMessage.trim();
    if (!trimmedName || !trimmedEmail || !trimmedMessage) {
      setError("Please fill in your name, email, and message.");
      return;
    }
    setStarting(true);
    try {
      const { data: conversation, error: insertError } = await visitorClient
        .from("chat_conversations")
        .insert({
          customer_name: trimmedName,
          customer_email: trimmedEmail,
          source_page: window.location.pathname,
          status: "waiting_human",
          visitor_token: getVisitorToken(),
        })
        .select("id")
        .single();

      if (insertError || !conversation) {
        setError("We could not start your chat. Please try again.");
        return;
      }

      const { data: message, error: messageError } = await visitorClient
        .from("chat_messages")
        .insert({
          conversation_id: conversation.id,
          sender_type: "customer",
          content: trimmedMessage,
        })
        .select("id, sender_type, content, created_at")
        .single();

      if (messageError || !message) {
        setError("Your chat started, but the first message could not be sent. Please try again.");
        return;
      }

      localStorage.setItem(CONVERSATION_KEY, conversation.id);
      setConversationId(conversation.id);
      setMessages([message as ChatMessage]);
      setStep("chat");

      if (agentOnline === false) {
        await visitorClient.from("chat_leads").insert({
          conversation_id: conversation.id,
          name: trimmedName,
          email: trimmedEmail,
        });
      }
    } catch {
      setError("Something went wrong starting your chat. Please try again.");
    } finally {
      setStarting(false);
    }
  };

  const sendReply = async () => {
    if (!conversationId) return;
    const content = reply.trim();
    if (!content) return;
    setSending(true);
    setError("");
    const { error: sendError } = await visitorClient
      .from("chat_messages")
      .insert({ conversation_id: conversationId, sender_type: "customer", content });
    if (sendError) {
      setError("Your message could not be sent. Please try again.");
    } else {
      setReply("");
      await loadMessages(conversationId);
    }
    setSending(false);
  };

  const openWidget = async () => {
    setIsOpen(true);
    setError("");
    const availability = await visitorClient.rpc("is_chat_agent_online");
    if (!availability.error) {
      setAgentOnline(Boolean(availability.data));
    }
    const stored = localStorage.getItem(CONVERSATION_KEY);
    if (stored) {
      const { data: conversation } = await visitorClient
        .from("chat_conversations")
        .select("id, status")
        .eq("id", stored)
        .maybeSingle();
      if (conversation) {
        if (conversation.status === "closed") {
          localStorage.removeItem(CONVERSATION_KEY);
          setConversationId(null);
          setStep("form");
        } else {
          setConversationId(conversation.id);
          setStep("chat");
        }
        return;
      }
      localStorage.removeItem(CONVERSATION_KEY);
    }
    setStep("form");
  };

  return (
    <>
      <button
        onClick={() => (isOpen ? setIsOpen(false) : void openWidget())}
        aria-label={isOpen ? "Close chat" : "Open Quozira live chat"}
        className="fixed bottom-6 right-6 z-50 flex h-16 w-16 items-center justify-center rounded-full bg-slate-950 text-white shadow-xl transition hover:scale-105"
      >
        {isOpen ? <X size={26} /> : <MessageCircle size={26} />}
      </button>

      {isOpen && (
        <div className="fixed bottom-24 right-6 z-50 flex h-[520px] w-[calc(100vw-3rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center gap-3 bg-slate-950 p-5 text-white">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10">
              <Headphones size={22} />
            </div>
            <div>
              <h3 className="font-semibold">Quozira Live Chat</h3>
              <p className="text-xs text-slate-300">
                {step === "chat" ? "Chatting with the Quozira team" : "We usually reply within minutes"}
              </p>
            </div>
          </div>

          {error && (
            <p role="alert" className="border-b border-red-100 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </p>
          )}

          {step === "form" && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void startChat();
              }}
              className="flex flex-1 flex-col gap-3 overflow-y-auto p-5"
            >
              {agentOnline === false ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  Our team is away right now. Leave your details and your message, and we will follow up by email as
                  soon as someone is available.
                </div>
              ) : (
                <p className="text-sm text-slate-600">
                  Send us a message and a member of our team will reply right here. If everyone is busy, we will
                  follow up by email.
                </p>
              )}
              <label className="text-xs font-semibold text-slate-700" htmlFor="chat-name">
                Your name
              </label>
              <input
                id="chat-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={160}
                required
                className="h-11 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-slate-900"
              />
              <label className="text-xs font-semibold text-slate-700" htmlFor="chat-email">
                Email
              </label>
              <input
                id="chat-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={254}
                required
                className="h-11 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-slate-900"
              />
              <label className="text-xs font-semibold text-slate-700" htmlFor="chat-message">
                Message
              </label>
              <textarea
                id="chat-message"
                value={firstMessage}
                onChange={(event) => setFirstMessage(event.target.value)}
                rows={4}
                maxLength={4000}
                required
                className="resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                disabled={starting}
                className="mt-1 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-60"
              >
                <Send size={15} />
                {starting ? "Starting chat..." : "Start chat"}
              </button>
              <p className="mt-auto text-center text-[10px] text-slate-400">Powered by Quozira</p>
            </form>
          )}

          {step === "chat" && (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
                {messages.length === 0 && (
                  <p className="py-8 text-center text-sm text-slate-500">Connecting you to the team...</p>
                )}
                {messages.map((message) => {
                  const isCustomer = message.sender_type === "customer";
                  const isSystem = message.sender_type === "system";
                  const isAgent = message.sender_type === "agent";
                  const label = isCustomer
                    ? "You"
                    : isSystem
                      ? "Quozira"
                      : isAgent
                        ? "Quozira Agent"
                        : "Quozira Assistant";
                  return (
                    <div
                      key={message.id}
                      className={`flex ${isCustomer ? "justify-end" : isSystem ? "justify-center" : "justify-start"}`}
                    >
                      <article
                        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm ${
                          isCustomer
                            ? "rounded-br-sm bg-slate-950 text-white"
                            : isSystem
                              ? "bg-slate-200 text-slate-700"
                              : isAgent
                                ? "rounded-bl-sm border border-[#b8ded8] bg-[#edf8f6] text-slate-800"
                                : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
                        }`}
                      >
                        <p className="mb-1 flex items-center gap-1 text-xs font-semibold opacity-75">
                          {!isCustomer && !isSystem && <UserRound size={12} />}
                          {label}
                        </p>
                        <p>{message.content}</p>
                        <time className="mt-2 block text-right text-[10px] opacity-70">
                          {timeLabel(message.created_at)}
                        </time>
                      </article>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void sendReply();
                }}
                className="border-t border-slate-200 bg-white p-4"
              >
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <input
                    value={reply}
                    onChange={(event) => setReply(event.target.value)}
                    maxLength={4000}
                    placeholder="Write a message..."
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !reply.trim()}
                    aria-label="Send message"
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-950 text-white disabled:opacity-50"
                  >
                    <Send size={16} />
                  </button>
                </div>
                <p className="mt-2 text-center text-[10px] text-slate-400">Powered by Quozira</p>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}
