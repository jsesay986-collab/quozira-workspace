import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const emailOtpTypes = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
] as const;

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const requestedNext = searchParams.get("next") ?? "/dashboard";
  const next = isSafeNext(requestedNext) ? requestedNext : "/dashboard";
  const response = NextResponse.redirect(new URL(next, request.url));
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return response;
  } else if (
    tokenHash &&
    type &&
    emailOtpTypes.includes(type as (typeof emailOtpTypes)[number])
  ) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as (typeof emailOtpTypes)[number],
    });
    if (!error) return response;
  }

  return NextResponse.redirect(new URL("/login?error=invite-link", request.url));
}

function isSafeNext(next: string) {
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\");
}
