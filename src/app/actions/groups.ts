"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ObjectId } from "mongodb";
import { collections, memberGroup, type GroupDoc, type Member } from "@/lib/groups";
import { getUser, requireUser } from "@/lib/session";
import { balanceOf } from "@/lib/ledger";
import { pickColor, token } from "@/lib/ids";
import { formatINR } from "@/lib/money";
import { createUser, type FormState } from "./profile";

const groupName = z.string().trim().min(1, "Give the group a name").max(50, "Keep it under 50 characters");
const personName = z.string().trim().min(1).max(40);

function newMember(name: string, extra: Partial<Member> = {}): Member {
  return { id: token(8), name, color: pickColor(name + Math.random()), ...extra };
}

export async function createGroup(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = groupName.safeParse(fd.get("name"));
  if (!name.success) return { error: name.error.issues[0].message };
  const people = fd
    .getAll("person")
    .map((p) => String(p).trim())
    .filter(Boolean)
    .slice(0, 30);
  for (const p of people) if (!personName.safeParse(p).success) return { error: "Names must be under 40 characters" };

  const me: Member = { id: token(8), userId: user._id, name: user.name, color: user.color, joinedAt: new Date() };
  const group: GroupDoc = {
    _id: new ObjectId(),
    name: name.data,
    inviteToken: token(16),
    createdBy: user._id,
    createdAt: new Date(),
    members: [me, ...people.map((p) => newMember(p, { addedBy: me.id }))],
  };
  const { groups, activity } = await collections();
  await groups.insertOne(group);
  await activity.insertOne({ groupId: group._id, kind: "created", actor: me.id, createdAt: new Date() });
  redirect(`/g/${group._id}?welcome=1`);
}

/**
 * Join through an invite link. Works signed-out: a name creates a profile on the spot.
 * `claim` lets the joiner take over a placeholder member (atomic: only if still unclaimed).
 */
export async function joinGroup(_: FormState, fd: FormData): Promise<FormState> {
  const invite = String(fd.get("token") ?? "");
  const claim = String(fd.get("claim") ?? "");
  const { groups, activity } = await collections();
  const group = await groups.findOne({ inviteToken: invite });
  if (!group) return { error: "This invite link has expired. Ask for a new one." };

  let user = await getUser();
  if (!user) {
    const name = personName.safeParse(fd.get("name"));
    if (!name.success) return { error: "Tell us your name first" };
    user = await createUser(name.data);
  }
  const uid = user._id;
  const existing = group.members.find((m) => m.userId?.equals(uid));
  if (existing && !existing.removed) redirect(`/g/${group._id}`);

  const now = new Date();
  if (existing?.removed) {
    // Rejoin: restore the original member so old expenses still point at them.
    await groups.updateOne(
      { _id: group._id, inviteToken: invite },
      { $set: { "members.$[m].removed": false, "members.$[m].name": user.name, "members.$[m].joinedAt": now } },
      { arrayFilters: [{ "m.userId": uid }] },
    );
    await activity.insertOne({ groupId: group._id, kind: "joined", actor: existing.id, createdAt: now });
    redirect(`/g/${group._id}`);
  }

  if (claim) {
    const res = await groups.updateOne(
      {
        _id: group._id,
        inviteToken: invite,
        "members.userId": { $ne: uid },
        members: { $elemMatch: { id: claim, userId: { $exists: false }, removed: { $ne: true } } },
      },
      { $set: { "members.$[m].userId": uid, "members.$[m].joinedAt": now, "members.$[m].name": user.name } },
      { arrayFilters: [{ "m.id": claim }] },
    );
    if (res.modifiedCount === 1) {
      const placeholder = group.members.find((m) => m.id === claim)!;
      await activity.insertOne({ groupId: group._id, kind: "claimed", actor: claim, subject: placeholder.name, createdAt: now });
      redirect(`/g/${group._id}`);
    }
    // Someone else claimed it in the meantime — fall through and join as a new member.
  }

  const me = newMember(user.name, { userId: uid, color: user.color, joinedAt: now });
  await groups.updateOne({ _id: group._id, inviteToken: invite, "members.userId": { $ne: uid } }, { $push: { members: me } });
  await activity.insertOne({ groupId: group._id, kind: "joined", actor: me.id, createdAt: now });
  redirect(`/g/${group._id}`);
}

export async function addPlaceholder(groupId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  if (!ctx) return { error: "Group not found" };
  const name = personName.safeParse(fd.get("name"));
  if (!name.success) return { error: "Enter a name" };
  const { groups, activity } = await collections();
  const m = newMember(name.data, { addedBy: ctx.me.id });
  await groups.updateOne({ _id: ctx.group._id }, { $push: { members: m } });
  await activity.insertOne({ groupId: ctx.group._id, kind: "added_member", actor: ctx.me.id, subject: m.id, createdAt: new Date() });
  revalidatePath(`/g/${groupId}`, "layout");
  return { ok: true };
}

export async function removeMember(groupId: string, memberId: string): Promise<FormState> {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  if (!ctx) return { error: "Group not found" };
  const target = ctx.group.members.find((m) => m.id === memberId && !m.removed);
  if (!target) return { error: "Member not found" };
  const bal = await balanceOf(ctx.group._id, memberId);
  if (bal !== 0) {
    return { error: `${target.name} ${bal > 0 ? "is owed" : "owes"} ${formatINR(Math.abs(bal))}. Settle up before removing.` };
  }
  const { groups, activity } = await collections();
  await groups.updateOne({ _id: ctx.group._id }, { $set: { "members.$[m].removed": true } }, { arrayFilters: [{ "m.id": memberId }] });
  await activity.insertOne({ groupId: ctx.group._id, kind: "removed_member", actor: ctx.me.id, subject: memberId, createdAt: new Date() });
  if (memberId === ctx.me.id) redirect("/groups");
  revalidatePath(`/g/${groupId}`, "layout");
  return { ok: true };
}

export async function renameGroup(groupId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  if (!ctx) return { error: "Group not found" };
  const name = groupName.safeParse(fd.get("name"));
  if (!name.success) return { error: name.error.issues[0].message };
  const { groups } = await collections();
  await groups.updateOne({ _id: ctx.group._id }, { $set: { name: name.data } });
  revalidatePath(`/g/${groupId}`, "layout");
  return { ok: true };
}

export async function resetInvite(groupId: string) {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  if (!ctx) return;
  const { groups } = await collections();
  await groups.updateOne({ _id: ctx.group._id }, { $set: { inviteToken: token(16) } });
  revalidatePath(`/g/${groupId}/people`);
}
