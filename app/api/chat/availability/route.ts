import { NextResponse, type NextRequest } from "next/server";
import {
  isAuthorizedWebsiteRequest,
  isWebsiteIntegrationConfigured,
} from "@/lib/chat-integration-auth";
import { getAnyChatAgentOnlineStatus } from "@/lib/supabase/chat-admin";

export async function GET(request: NextRequest) {
  if (!isWebsiteIntegrationConfigured()) {
    return NextResponse.json(
      { error: "Chat availability integration is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!isAuthorizedWebsiteRequest(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await getAnyChatAgentOnlineStatus();
    if (result.error) {
      console.error("Chat availability query failed:", result.error);
      return NextResponse.json(
        { error: "Chat availability could not be checked." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(
      { online: result.isOnline },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Chat availability endpoint failed:", error);
    return NextResponse.json(
      { error: "Chat availability could not be checked." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
