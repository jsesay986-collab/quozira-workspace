import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getAnyChatAgentOnlineStatus } from "@/lib/supabase/chat-admin";

function isAuthorized(request: NextRequest) {
  const expectedSecret = process.env.WEBSITE_SHARED_SECRET;
  const authorization = request.headers.get("authorization");
  if (!expectedSecret || !authorization?.startsWith("Bearer ")) return false;

  const providedSecret = authorization.slice("Bearer ".length);
  const expected = Buffer.from(expectedSecret);
  const provided = Buffer.from(providedSecret);
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}

export async function GET(request: NextRequest) {
  if (!process.env.WEBSITE_SHARED_SECRET) {
    return NextResponse.json(
      { error: "Chat availability integration is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!isAuthorized(request)) {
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
