"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ObjectId } from "mongodb";
import { collections } from "@/lib/groups";
import { startSession, endSession, requireUser, getUser, type UserDoc } from "@/lib/session";
import { pickColor, token } from "@/lib/ids";

export type FormState = { error?: string; ok?: boolean } | undefined;

const nameSchema = z.string().trim().min(1, "Tell us your name").max(40, "Keep it under 40 characters");
const upiSchema = z
  .string()
  .trim()
  .max(60)
  .refine((v) => v === "" || /^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(v), "That doesn't look like a UPI ID (name@bank)");

function safeNext(next: unknown): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/groups";
}

export async function createUser(name: string): Promise<UserDoc> {
  const { users } = await collections();
  const doc: UserDoc = {
    _id: new ObjectId(),
    name,
    color: pickColor(name + Date.now()),
    loginKey: token(18),
    sessionVersion: 1,
    createdAt: new Date(),
  };
  await users.insertOne(doc);
  await startSession(doc);
  return doc;
}

export async function startProfile(_: FormState, fd: FormData): Promise<FormState> {
  const name = nameSchema.safeParse(fd.get("name"));
  if (!name.success) return { error: name.error.issues[0].message };
  if (!(await getUser())) await createUser(name.data);
  redirect(safeNext(fd.get("next")));
}

export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = nameSchema.safeParse(fd.get("name"));
  if (!name.success) return { error: name.error.issues[0].message };
  const upi = upiSchema.safeParse(fd.get("upiId") ?? "");
  if (!upi.success) return { error: upi.error.issues[0].message };
  const { users, groups } = await collections();
  await users.updateOne({ _id: user._id }, upi.data ? { $set: { name: name.data, upiId: upi.data } } : { $set: { name: name.data }, $unset: { upiId: "" } });
  // Keep the display name in every group in sync.
  await groups.updateMany({ "members.userId": user._id }, { $set: { "members.$[m].name": name.data } }, { arrayFilters: [{ "m.userId": user._id }] });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function signOut() {
  await endSession();
  redirect("/");
}

/** Rotates the login link and logs out every other device. */
export async function signOutOtherDevices() {
  const user = await requireUser();
  const { users } = await collections();
  const sv = user.sessionVersion + 1;
  await users.updateOne({ _id: user._id }, { $set: { sessionVersion: sv, loginKey: token(18) } });
  await startSession({ _id: user._id, sessionVersion: sv });
  revalidatePath("/me");
}
