"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { collections } from "@/lib/groups";
import { startSession, endSession, requireUser } from "@/lib/session";
import { token } from "@/lib/ids";

export type FormState = { error?: string; ok?: boolean } | undefined;

const nameSchema = z.string().trim().min(1, "Tell us your name").max(40, "Keep it under 40 characters");
const upiSchema = z
  .string()
  .trim()
  .max(60)
  .refine((v) => v === "" || /^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(v), "That doesn't look like a UPI ID (name@bank)");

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

/** Logs out every other device. */
export async function signOutOtherDevices() {
  const user = await requireUser();
  const { users } = await collections();
  const sv = user.sessionVersion + 1;
  await users.updateOne({ _id: user._id }, { $set: { sessionVersion: sv, loginKey: token(18) } });
  await startSession({ _id: user._id, sessionVersion: sv });
  revalidatePath("/me");
}

/**
 * Profile photo: "upload" uses a photo they just uploaded, "google" goes back to their Google photo,
 * "cartoon" shows the generated face. Any choice stops Google sign-ins from replacing it, except "google".
 */
export async function setProfilePhoto(choice: "upload" | "google" | "cartoon", url?: string): Promise<FormState> {
  const user = await requireUser();
  const { users } = await collections();
  if (choice === "upload") {
    let ok = false;
    try {
      const u = new URL(url ?? "");
      ok = u.protocol === "https:" && u.hostname.endsWith(".public.blob.vercel-storage.com") && u.pathname.startsWith(`/avatars/${user._id.toHexString()}/`);
    } catch {}
    if (!ok) return { error: "That photo didn't upload properly. Try again." };
    await users.updateOne({ _id: user._id }, { $set: { picture: url, pictureCustom: true } });
  } else if (choice === "google") {
    const g = user.googlePicture ?? (!user.pictureCustom ? user.picture : undefined);
    if (!g) return { error: "No Google photo found. Sign out and back in with Google to fetch it." };
    await users.updateOne({ _id: user._id }, { $set: { picture: g }, $unset: { pictureCustom: "" } });
  } else {
    await users.updateOne({ _id: user._id }, { $unset: { picture: "" }, $set: { pictureCustom: true } });
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
