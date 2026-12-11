import "server-only";
import { ObjectId } from "mongodb";
import { collections, type GroupDoc, type Member } from "./groups";
import type { UserDoc } from "./session";
import { pickColor, token } from "./ids";

/** Someone you already share a group with, safe to show you: name, face and a hint of their email. */
export type Contact = { userId: string; name: string; color: string; picture?: string; emailHint?: string; groups: number };

/** "riya.menon@gmail.com" → "ri•••@gmail.com": enough to tell two Riyas apart, not enough to harvest. */
export function maskEmail(email?: string): string | undefined {
  if (!email) return undefined;
  const [local, domain] = email.split("@");
  if (!domain) return undefined;
  return `${local.slice(0, 2)}•••@${domain}`;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function normalEmail(raw: unknown): string | null {
  const e = String(raw ?? "").trim().toLowerCase();
  return e.length <= 120 && EMAIL.test(e) ? e : null;
}

/** "riya.menon_92@gmail.com" → "Riya Menon": a readable stand-in until they sign in with their real name. */
export function nameFromEmail(email: string): string {
  const words = email.split("@")[0].replace(/[0-9]+/g, " ").split(/[._\-+\s]+/).filter(Boolean);
  const n = words.map((w) => w[0].toUpperCase() + w.slice(1)).join(" ").slice(0, 40).trim();
  return n || email.split("@")[0].slice(0, 40);
}

/** Everyone with an account who is in at least one live group with `user`, most-shared first. */
export async function contactsOf(user: UserDoc, excludeGroup?: GroupDoc): Promise<Contact[]> {
  const { groups, users } = await collections();
  const mine = await groups
    .find({ deletedAt: { $exists: false }, members: { $elemMatch: { userId: user._id, removed: { $ne: true } } } }, { projection: { members: 1 } })
    .toArray();
  const count = new Map<string, number>();
  for (const g of mine)
    for (const m of g.members)
      if (m.userId && !m.removed && !m.userId.equals(user._id)) count.set(m.userId.toHexString(), (count.get(m.userId.toHexString()) ?? 0) + 1);
  const skip = new Set(excludeGroup?.members.filter((m) => m.userId && !m.removed).map((m) => m.userId!.toHexString()) ?? []);
  const ids = [...count.keys()].filter((id) => !skip.has(id));
  if (!ids.length) return [];
  const docs = await users.find({ _id: { $in: ids.map((id) => new ObjectId(id)) } }, { projection: { name: 1, color: 1, picture: 1, email: 1 } }).toArray();
  return docs
    .map((u) => ({ userId: u._id.toHexString(), name: u.name, color: u.color, picture: u.picture, emailHint: maskEmail(u.email), groups: count.get(u._id.toHexString()) ?? 0 }))
    .sort((a, b) => b.groups - a.groups || a.name.localeCompare(b.name));
}

export type PeopleToAdd = { members: Member[]; restore: string[]; skipped: number };

/**
 * Turns picked contacts and typed emails into group members. Contacts must really be people the
 * adder shares a group with. An email that belongs to an account adds that account; otherwise it adds
 * an invited placeholder that links up when they first sign in with Google.
 */
export async function resolvePeople(adder: UserDoc, contactIds: string[], rawEmails: string[], group: Pick<GroupDoc, "members"> | null, addedBy: string): Promise<PeopleToAdd | { error: string }> {
  const { users } = await collections();
  const known = new Map((await contactsOf(adder)).map((c) => [c.userId, c]));
  const emails: string[] = [];
  for (const raw of rawEmails) {
    const e = normalEmail(raw);
    if (!e) return { error: `“${String(raw).slice(0, 60)}” doesn't look like an email address.` };
    if (!emails.includes(e)) emails.push(e);
  }
  if (contactIds.length + emails.length > 30) return { error: "Add up to 30 people at a time." };

  const accounts = new Map<string, UserDoc>();
  for (const id of new Set(contactIds)) {
    if (!known.has(id)) return { error: "You can only pick people you already share a group with." };
  }
  if (contactIds.length) {
    for (const u of await users.find({ _id: { $in: [...new Set(contactIds)].map((id) => new ObjectId(id)) } }).toArray()) accounts.set(u._id.toHexString(), u);
  }
  const placeholders: string[] = [];
  if (emails.length) {
    const found = await users.find({ email: { $in: emails } }).toArray();
    for (const e of emails) {
      const u = found.find((x) => x.email?.toLowerCase() === e);
      if (u) accounts.set(u._id.toHexString(), u);
      else placeholders.push(e);
    }
  }

  const existing = group?.members ?? [];
  const out: PeopleToAdd = { members: [], restore: [], skipped: 0 };
  for (const [id, u] of accounts) {
    if (u._id.equals(adder._id)) { out.skipped++; continue; }
    const m = existing.find((x) => x.userId?.toHexString() === id);
    if (m && !m.removed) { out.skipped++; continue; }
    if (m?.removed) { out.restore.push(m.id); continue; }
    out.members.push({ id: token(8), userId: u._id, name: u.name, color: u.color, joinedAt: new Date(), addedBy });
  }
  for (const e of placeholders) {
    if (existing.some((x) => x.email === e && !x.removed)) { out.skipped++; continue; }
    const name = nameFromEmail(e);
    out.members.push({ id: token(8), name, color: pickColor(e), email: e, addedBy });
  }
  return out;
}

/** After a Google sign-in: take over every placeholder that was invited with this email. */
export async function linkInvites(user: UserDoc): Promise<void> {
  const email = user.email?.toLowerCase();
  if (!email) return;
  const { groups, activity } = await collections();
  const list = await groups.find({ deletedAt: { $exists: false }, members: { $elemMatch: { email, userId: { $exists: false }, removed: { $ne: true } } } }).toArray();
  for (const g of list) {
    if (g.members.some((m) => m.userId?.equals(user._id) && !m.removed)) continue; // already in it another way
    const target = g.members.find((m) => m.email === email && !m.userId && !m.removed)!;
    const res = await groups.updateOne(
      { _id: g._id, "members.userId": { $ne: user._id }, members: { $elemMatch: { id: target.id, userId: { $exists: false } } } },
      { $set: { "members.$[m].userId": user._id, "members.$[m].name": user.name, "members.$[m].color": user.color, "members.$[m].joinedAt": new Date() }, $unset: { "members.$[m].email": "" } },
      { arrayFilters: [{ "m.id": target.id }] },
    );
    if (res.modifiedCount) await activity.insertOne({ groupId: g._id, kind: "joined", actor: target.id, createdAt: new Date() });
  }
}

