"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ObjectId } from "mongodb";
import { collections, memberGroup, isTracker, type GroupDoc, type Member } from "@/lib/groups";
import { requireUser } from "@/lib/session";
import { loadLedger, withLedgerLock } from "@/lib/ledger";
import { isSettled } from "@/lib/settlement";
import { pickColor, token } from "@/lib/ids";
import { formatINR } from "@/lib/money";
import type { FormState } from "./profile";
import { resolvePeople } from "@/lib/contacts";

const groupName = z.string().trim().min(1, "Give the group a name").max(50, "Keep it under 50 characters");
const personName = z.string().trim().min(1).max(40);

function newMember(name: string, extra: Partial<Member> = {}): Member {
  return { id: token(8), name, color: pickColor(name + Math.random()), ...extra };
}

export async function createGroup(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = groupName.safeParse(fd.get("name"));
  if (!name.success) return { error: name.error.issues[0].message };
  const me: Member = { id: token(8), userId: user._id, name: user.name, color: user.color, joinedAt: new Date() };
  const picked = await resolvePeople(user, fd.getAll("contact").map(String), fd.getAll("email").map(String), null, me.id);
  if ("error" in picked) return { error: picked.error };
  const group: GroupDoc = {
    _id: new ObjectId(),
    name: name.data,
    inviteToken: token(16),
    createdBy: user._id,
    createdAt: new Date(),
    members: [me, ...picked.members],
    ...(fd.get("kind") === "track" ? { kind: "track" as const } : {}),
  };
  const { groups, activity } = await collections();
  await groups.insertOne(group);
  await activity.insertOne({ groupId: group._id, kind: "created", actor: me.id, createdAt: new Date() });
  revalidatePath("/groups");
  redirect(`/g/${group._id}?welcome=1`);
}

/**
 * Join through an invite link. The visitor must be signed in (with Google) first.
 * `claim` lets the joiner take over a placeholder member (atomic: only if still unclaimed).
 */
export async function joinGroup(_: FormState, fd: FormData): Promise<FormState> {
  const invite = String(fd.get("token") ?? "");
  const claim = String(fd.get("claim") ?? "");
  const { groups, activity } = await collections();
  const group = await groups.findOne({ inviteToken: invite, deletedAt: { $exists: false } });
  if (!group) return { error: "This invite link has expired. Ask for a new one." };

  const user = await requireUser(`/join/${invite}`);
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
    revalidatePath("/groups");
    revalidatePath(`/g/${group._id}`, "layout");
    redirect(`/g/${group._id}`);
  }

  if (claim) {
    const res = await groups.updateOne(
      {
        _id: group._id,
        inviteToken: invite,
        "members.userId": { $ne: uid },
        members: { $elemMatch: { id: claim, userId: { $exists: false }, email: { $exists: false }, removed: { $ne: true } } },
      },
      { $set: { "members.$[m].userId": uid, "members.$[m].joinedAt": now, "members.$[m].name": user.name } },
      { arrayFilters: [{ "m.id": claim }] },
    );
    if (res.modifiedCount === 1) {
      const placeholder = group.members.find((m) => m.id === claim)!;
      await activity.insertOne({ groupId: group._id, kind: "claimed", actor: claim, subject: placeholder.name, createdAt: now });
      revalidatePath("/groups");
      revalidatePath(`/g/${group._id}`, "layout");
      redirect(`/g/${group._id}`);
    }
    // Someone else claimed it in the meantime — fall through and join as a new member.
  }

  const me = newMember(user.name, { userId: uid, color: user.color, joinedAt: now });
  await groups.updateOne({ _id: group._id, inviteToken: invite, "members.userId": { $ne: uid } }, { $push: { members: me } });
  await activity.insertOne({ groupId: group._id, kind: "joined", actor: me.id, createdAt: now });
  revalidatePath("/groups");
  revalidatePath(`/g/${group._id}`, "layout");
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

/** Adds people you already know, or anyone by Google email, to an existing group. */
export async function addPeople(groupId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  if (!ctx) return { error: "Group not found" };
  const contacts = fd.getAll("contact").map(String);
  const emails = fd.getAll("email").map(String);
  if (!contacts.length && !emails.length) return { error: "Pick someone or type their email" };
  const picked = await resolvePeople(user, contacts, emails, ctx.group, ctx.me.id);
  if ("error" in picked) return { error: picked.error };
  const { groups, activity } = await collections();
  const now = new Date();
  if (picked.members.length) await groups.updateOne({ _id: ctx.group._id }, { $push: { members: { $each: picked.members } } });
  for (const id of picked.restore) await groups.updateOne({ _id: ctx.group._id }, { $set: { "members.$[m].removed": false } }, { arrayFilters: [{ "m.id": id }] });
  const added = [...picked.members.map((m) => m.id), ...picked.restore];
  if (added.length) await activity.insertMany(added.map((subject) => ({ groupId: ctx.group._id, kind: "added_member" as const, actor: ctx.me.id, subject, createdAt: now })));
  revalidatePath("/groups");
  revalidatePath(`/g/${groupId}`, "layout");
  if (!added.length) return { error: picked.skipped ? "They're already in this group." : "Nobody to add." };
  return { ok: true };
}

export async function removeMember(groupId: string, memberId: string): Promise<FormState> {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  if (!ctx) return { error: "Group not found" };
  const target = ctx.group.members.find((m) => m.id === memberId && !m.removed);
  if (!target) return { error: "Member not found" };
  const isCreator = ctx.group.createdBy.equals(user._id);
  if (memberId !== ctx.me.id && !isCreator) return { error: "Only the person who created the group can remove people." };
  if (memberId === ctx.me.id && isCreator) return { error: "You created this group, so you can't leave it." };
  // In a spend tracker nobody owes anybody, so people can leave any time.
  const { groups, activity } = await collections();
  // Check and remove under the ledger lock, so a bill or payment saved at the same moment can't
  // leave someone gone with money still open.
  const err = await withLedgerLock(ctx.group._id, async (session, fresh) => {
    if (!isTracker(fresh)) {
      const { settlement } = await loadLedger(fresh, session);
      if (!isSettled(settlement, memberId)) {
        const open = settlement.plan.filter((t) => t.from === memberId || t.to === memberId);
        const owes = open.filter((t) => t.from === memberId).reduce((a, t) => a + t.amount, 0);
        const owed = open.filter((t) => t.to === memberId).reduce((a, t) => a + t.amount, 0);
        const what = [owes ? `owes ${formatINR(owes)}` : "", owed ? `is owed ${formatINR(owed)}` : ""].filter(Boolean).join(" and ");
        return `${target.name} ${what}. Settle up before removing.`;
      }
    }
    await groups.updateOne({ _id: ctx.group._id }, { $set: { "members.$[m].removed": true } }, { arrayFilters: [{ "m.id": memberId }], session });
    return undefined;
  });
  if (err) return { error: err };
  await activity.insertOne({ groupId: ctx.group._id, kind: "removed_member", actor: ctx.me.id, subject: memberId, createdAt: new Date() });
  revalidatePath("/groups");
  if (memberId === ctx.me.id) redirect("/groups");
  revalidatePath(`/g/${groupId}`, "layout");
  return { ok: true };
}

/** Creator only: bring back someone who left (their old history is still attached). */
export async function restoreMember(groupId: string, memberId: string): Promise<FormState> {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  if (!ctx) return { error: "Group not found" };
  if (!ctx.group.createdBy.equals(user._id)) return { error: "Only the person who created the group can add people back." };
  const { groups, activity } = await collections();
  const res = await groups.updateOne(
    { _id: ctx.group._id, members: { $elemMatch: { id: memberId, removed: true } } },
    { $set: { "members.$[m].removed": false } },
    { arrayFilters: [{ "m.id": memberId }] },
  );
  if (!res.modifiedCount) return { error: "Member not found" };
  await activity.insertOne({ groupId: ctx.group._id, kind: "added_member", actor: ctx.me.id, subject: memberId, createdAt: new Date() });
  revalidatePath(`/g/${groupId}`, "layout");
  return { ok: true };
}

/**
 * "That's me": a joined member takes over a placeholder (someone added by name before joining).
 * Their own entry's expenses and payments are moved onto the placeholder, so one person ends
 * up with one combined balance.
 */
export async function claimPlaceholder(groupId: string, placeholderId: string): Promise<FormState> {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  if (!ctx) return { error: "Group not found" };
  const { group, me } = ctx;
  const target = group.members.find((m) => m.id === placeholderId);
  if (!target || target.userId || target.removed || target.id === me.id) return { error: "Someone already took that name." };
  if (target.email) return { error: "That spot is saved for an invited email. It links up when they sign in with it." };

  const { groups, expenses, settlements, activity } = await collections();
  // 1. Atomically hand the placeholder to this user and retire their old entry.
  const res = await groups.updateOne(
    {
      _id: group._id,
      members: { $elemMatch: { id: placeholderId, userId: { $exists: false }, removed: { $ne: true } } },
      "members.id": me.id,
    },
    {
      $set: {
        "members.$[p].userId": user._id,
        "members.$[p].name": user.name,
        "members.$[p].color": user.color,
        "members.$[p].joinedAt": new Date(),
        "members.$[o].removed": true,
        "members.$[o].mergedInto": placeholderId,
      },
      $unset: { "members.$[o].userId": "" },
    },
    { arrayFilters: [{ "p.id": placeholderId }, { "o.id": me.id }] },
  );
  if (!res.modifiedCount) return { error: "Someone already took that name." };

  // 2. Move the old entry's records onto the placeholder, combining shares on shared bills.
  const mine = await expenses.find({ groupId: group._id, $or: [{ paidBy: me.id }, { "splits.memberId": me.id }] }).toArray();
  for (const e of mine) {
    const merged: typeof e.splits = [];
    for (const sp of e.splits) {
      const id = sp.memberId === me.id ? placeholderId : sp.memberId;
      const hit = merged.find((x) => x.memberId === id);
      if (hit) {
        hit.amount += sp.amount;
        if (hit.weight !== undefined || sp.weight !== undefined) hit.weight = (hit.weight ?? 0) + (sp.weight ?? 0);
      } else merged.push({ ...sp, memberId: id });
    }
    await expenses.updateOne(
      { _id: e._id },
      { $set: { paidBy: e.paidBy === me.id ? placeholderId : e.paidBy, splits: merged, ...(e.createdBy === me.id ? { createdBy: placeholderId } : {}) }, $inc: { version: 1 } },
    );
  }
  const pays = await settlements.find({ groupId: group._id, $or: [{ from: me.id }, { to: me.id }] }).toArray();
  for (const st of pays) {
    const from = st.from === me.id ? placeholderId : st.from;
    const to = st.to === me.id ? placeholderId : st.to;
    await settlements.updateOne({ _id: st._id }, from === to ? { $set: { from, to, deletedAt: new Date(), deletedBy: placeholderId } } : { $set: { from, to } });
  }
  await activity.insertOne({ groupId: group._id, kind: "claimed", actor: placeholderId, subject: placeholderId, text: target.name, createdAt: new Date() });
  revalidatePath(`/g/${groupId}`, "layout");
  revalidatePath("/groups");
  return { ok: true };
}

/** Hide or show a group in your own list. Nothing changes for anyone else. */
export async function setArchived(groupId: string, archived: boolean): Promise<FormState> {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  if (!ctx) return { error: "Group not found" };
  const { groups } = await collections();
  await groups.updateOne({ _id: ctx.group._id }, { $set: { "members.$[m].archived": archived } }, { arrayFilters: [{ "m.id": ctx.me.id }] });
  revalidatePath("/groups");
  revalidatePath(`/g/${groupId}`, "layout");
  return { ok: true };
}

/** Creator only, and only once nobody owes anybody, so no one loses track of money. */
export async function deleteGroup(groupId: string, confirmName: string): Promise<FormState> {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  if (!ctx) return { error: "Group not found" };
  if (!ctx.group.createdBy.equals(user._id)) return { error: "Only the person who created the group can delete it." };
  if (confirmName.trim().toLowerCase() !== ctx.group.name.trim().toLowerCase()) return { error: "Type the group's name exactly to confirm." };
  const { settlement } = await loadLedger(ctx.group);
  const open = isTracker(ctx.group) ? [] : ctx.group.members.filter((m) => !isSettled(settlement, m.id));
  if (open.length) {
    return { error: `${open.map((m) => m.name).join(", ")} ${open.length === 1 ? "isn't" : "aren't"} settled up yet. Settle everything before deleting, or archive the group instead.` };
  }
  const { groups } = await collections();
  await groups.updateOne({ _id: ctx.group._id, deletedAt: { $exists: false } }, { $set: { deletedAt: new Date(), inviteToken: token(16) } });
  revalidatePath("/groups");
  redirect("/groups");
}

export async function renameGroup(groupId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  if (!ctx) return { error: "Group not found" };
  if (!ctx.group.createdBy.equals(user._id)) return { error: "Only the person who created the group can rename it." };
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
  if (!ctx || !ctx.group.createdBy.equals(user._id)) return;
  const { groups } = await collections();
  await groups.updateOne({ _id: ctx.group._id }, { $set: { inviteToken: token(16) } });
  revalidatePath(`/g/${groupId}/people`);
}
