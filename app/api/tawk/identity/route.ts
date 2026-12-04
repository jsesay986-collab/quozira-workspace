import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";

export async function GET() {
  const { user, profile } = await requireUser();
  const siteApiKey = process.env.TAWK_SITE_API_KEY;

  if (!siteApiKey) {
    return NextResponse.json(
      { error: "Tawk.to visitor identity is not configured on the server." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const identity = {
    userId: user.id,
    hash: createHmac("sha256", siteApiKey).update(user.id).digest("hex"),
    name: profile.full_name ?? user.email?.split("@")[0] ?? "Workspace member",
    email: user.email ?? undefined,
  };

  return NextResponse.json(identity, {
    headers: {
      "Cache-Control": "no-store, private",
      "Vary": "Cookie",
    },
  });
}
