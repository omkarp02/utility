import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { ObjectId } from "mongodb";
import { getDb } from "./db";

const COOKIE = "tab_session";
const secret = () => new TextEncoder().encode(process.env.AUTH_SECRET || "dev-only-secret-change-me");

export type UserDoc = {
  _id: ObjectId;
  name: string;
  upiId?: string;
  color: string;
  loginKey: string;
  sessionVersion: number;
  createdAt: Date;
  /** Google account subject id; present once the user signs in with Google. */
  googleSub?: string;
  email?: string;
  /** The photo shown for this person: their Google photo, or one they chose on their profile. */
  picture?: string;
  /** Latest Google profile photo, kept so they can switch back to it. */
  googlePicture?: string;
  /** They picked their own photo (or the cartoon face), so Google sign-ins must not replace it. */
  pictureCustom?: boolean;
};

export async function startSession(user: Pick<UserDoc, "_id" | "sessionVersion">) {
  const jwt = await new SignJWT({ sv: user.sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user._id.toHexString())
    .setIssuedAt()
    .setExpirationTime("365d")
    .sign(secret());
  (await cookies()).set(COOKIE, jwt, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

/** Current user or null. Deduped per request. */
export const getUser = cache(async (): Promise<UserDoc | null> => {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  try {
    const { payload } = await jwtVerify(raw, secret());
    if (!payload.sub || !ObjectId.isValid(payload.sub)) return null;
    const db = await getDb();
    const user = await db.collection<UserDoc>("users").findOne({ _id: new ObjectId(payload.sub) });
    if (!user || user.sessionVersion !== payload.sv) return null;
    return user;
  } catch {
    return null;
  }
});

export async function requireUser(next?: string): Promise<UserDoc> {
  const u = await getUser();
  if (!u) redirect(next ? `/start?next=${encodeURIComponent(next)}` : "/start");
  return u;
}
