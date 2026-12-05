import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  isAuthorizedWebsiteRequest,
  isWebsiteIntegrationConfigured,
} from "@/lib/chat-integration-auth";
import { createChatAdminClient } from "@/lib/supabase/chat-admin";

const handoffSchema = z.object({
  conversationId: z.uuid(),
  reason: z.string().trim().min(1).max(180),
});

export async function POST(request: NextRequest) {
  if (!isWebsiteIntegrationConfigured()) {
    return NextResponse.json(
      { error: "Chat handoff integration is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!isAuthorizedWebsiteRequest(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 4096) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    const text = await request.text();
    if (Buffer.byteLength(text, "utf8") > 4096) {
      return NextResponse.json({ error: "Request is too large." }, { status: 413 });
    }
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON request." }, { status: 400 });
  }

  const parsed = handoffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid handoff request." }, { status: 400 });
  }

  try {
    const supabase = createChatAdminClient();
    const { data: conversation, error: conversationError } = await supabase
      .from("chat_conversations")
      .select("id, assigned_agent_id")
      .eq("id", parsed.data.conversationId)
      .maybeSingle();

    if (conversationError) {
      console.error("Chat handoff conversation lookup failed:", conversationError.message);
      return NextResponse.json(
        { error: "The conversation could not be loaded." },
        { status: 503 },
      );
    }
    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    const { data: pendingRequest, error: pendingLookupError } = await supabase
      .from("chat_handover_requests")
      .select("id")
      .eq("conversation_id", parsed.data.conversationId)
      .eq("status", "pending")
      .limit(1)
      .maybeSingle();
    if (pendingLookupError) {
      console.error("Chat handoff request lookup failed:", pendingLookupError.message);
      return NextResponse.json(
        { error: "The handoff request could not be checked." },
        { status: 503 },
      );
    }

    if (!pendingRequest) {
      const { error: insertError } = await supabase.from("chat_handover_requests").insert({
        conversation_id: parsed.data.conversationId,
        reason: parsed.data.reason,
        status: "pending",
        requested_at: new Date().toISOString(),
      });
      if (insertError) {
        console.error("Chat handoff request could not be saved:", insertError.message);
        return NextResponse.json(
          { error: "The handoff request could not be saved." },
          { status: 503 },
        );
      }
    }

    const update: {
      status: "waiting_human";
      last_message_at: string;
      assigned_agent_id?: string | null;
    } = {
      status: "waiting_human",
      last_message_at: new Date().toISOString(),
    };
    if (!conversation.assigned_agent_id) {
      update.assigned_agent_id = null;
    }
    const { error: updateError } = await supabase
      .from("chat_conversations")
      .update(update)
      .eq("id", parsed.data.conversationId);

    if (updateError) {
      console.error("Chat conversation handoff status could not be saved:", updateError.message);
      return NextResponse.json(
        { error: "The conversation could not be queued for an agent." },
        { status: 503 },
      );
    }

    return NextResponse.json(
      { ok: true, status: "waiting_human" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Chat handoff endpoint failed:", error);
    return NextResponse.json(
      { error: "The conversation could not be queued for an agent." },
      { status: 503 },
    );
  }
}
