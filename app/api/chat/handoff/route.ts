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

function logHandoffError(code: string | null | undefined, message: string) {
  console.error("Chat handoff failed.", {
    code: code || "UNKNOWN",
    message,
  });
}

async function readJsonBody(
  request: Request,
  maxBytes: number,
): Promise<
  | { kind: "ok"; value: unknown }
  | { kind: "invalid" }
  | { kind: "too-large" }
> {
  const reader = request.body?.getReader();
  if (!reader) return { kind: "invalid" };

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return { kind: "too-large" };
      }
      chunks.push(value);
    }
  } catch {
    return { kind: "invalid" };
  } finally {
    reader.releaseLock();
  }

  try {
    const text = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("utf8");
    return { kind: "ok", value: JSON.parse(text) };
  } catch {
    return { kind: "invalid" };
  }
}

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

  const contentLengthHeader = request.headers.get("content-length");
  const contentLength = contentLengthHeader ? Number(contentLengthHeader) : null;
  if (contentLength !== null && Number.isFinite(contentLength) && contentLength > 4096) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }

  const bodyResult = await readJsonBody(request, 4096);
  if (bodyResult.kind === "too-large") {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }
  if (bodyResult.kind === "invalid") {
    return NextResponse.json({ error: "Invalid JSON request." }, { status: 400 });
  }

  const parsed = handoffSchema.safeParse(bodyResult.value);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid handoff request." }, { status: 400 });
  }

  try {
    const supabase = createChatAdminClient();
    const { data: queued, error } = await supabase.rpc("queue_chat_handover", {
      p_conversation_id: parsed.data.conversationId,
      p_reason: parsed.data.reason,
    });

    if (error) {
      logHandoffError(error.code, error.message);
      return NextResponse.json(
        { error: "The conversation could not be queued for an agent." },
        { status: 503 },
      );
    }
    if (!queued) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    return NextResponse.json(
      { ok: true, status: "waiting_human" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    logHandoffError(
      error instanceof Error ? error.name : "UNEXPECTED",
      error instanceof Error ? error.message : "Unexpected handoff failure.",
    );
    return NextResponse.json(
      { error: "The conversation could not be queued for an agent." },
      { status: 503 },
    );
  }
}
