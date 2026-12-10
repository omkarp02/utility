import { NextResponse, type NextRequest } from "next/server";
import { GOOGLE_STATE_COOKIE, authorizeUrl, googleEnabled } from "@/lib/google";
import { token } from "@/lib/ids";

/** Starts Google sign-in. `?next=/path` is where to land afterwards. */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  if (!googleEnabled()) return NextResponse.redirect(new URL("/start?error=google_off", origin));
  const next = searchParams.get("next") ?? "/groups";
  const state = token(16);
  const res = NextResponse.redirect(authorizeUrl(origin, state));
  res.cookies.set(GOOGLE_STATE_COOKIE, JSON.stringify({ state, next }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 600,
  });
  return res;
}
