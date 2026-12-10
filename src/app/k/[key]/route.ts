import { NextResponse, type NextRequest } from "next/server";
import { collections } from "@/lib/groups";
import { startSession } from "@/lib/session";

/** Personal login link: opens your profile on a new device. */
export async function GET(request: NextRequest, ctx: RouteContext<"/k/[key]">) {
  const { key } = await ctx.params;
  const { users } = await collections();
  const user = typeof key === "string" && key.length >= 20 ? await users.findOne({ loginKey: key }) : null;
  if (!user) return NextResponse.redirect(new URL("/start?expired=1", request.url));
  await startSession(user);
  return NextResponse.redirect(new URL("/groups", request.url));
}
