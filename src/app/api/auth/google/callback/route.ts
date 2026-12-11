import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { GOOGLE_STATE_COOKIE, exchangeCode, googleEnabled } from "@/lib/google";
import { accountForGoogle } from "@/lib/accounts";
import { linkInvites } from "@/lib/contacts";
import { getUser, startSession } from "@/lib/session";

function safeNext(next: unknown): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/groups";
}

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const fail = (why: string) => NextResponse.redirect(new URL(`/start?error=${why}`, origin));
  if (!googleEnabled()) return fail("google_off");

  const jar = await cookies();
  const raw = jar.get(GOOGLE_STATE_COOKIE)?.value;
  jar.delete({ name: GOOGLE_STATE_COOKIE, path: "/api/auth/google" });
  let saved: { state?: string; next?: string } = {};
  try {
    saved = JSON.parse(raw ?? "{}");
  } catch {}

  const code = searchParams.get("code");
  if (searchParams.get("error")) return fail("google_cancelled");
  if (!code || !saved.state || saved.state !== searchParams.get("state")) return fail("google_state");

  try {
    const profile = await exchangeCode(origin, code);
    const user = await accountForGoogle(profile, await getUser());
    await startSession(user);
    // Anyone who invited this email before they had an account: link those groups now.
    await linkInvites(user).catch((e) => console.error("linking invites failed", e));
  } catch (e) {
    console.error("google sign-in failed", e);
    return fail("google_failed");
  }
  return NextResponse.redirect(new URL(safeNext(saved.next), origin));
}
