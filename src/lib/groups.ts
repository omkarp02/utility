import "server-only";
import { ObjectId } from "mongodb";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getDb } from "./db";
import type { UserDoc } from "./session";
import type { SplitMode, Split } from "./money";

export type Member = {
  id: string;
  userId?: ObjectId;
  name: string;
  color: string;
  joinedAt?: Date;
  addedBy?: string;
  removed?: boolean;
};
export type GroupDoc = {
  _id: ObjectId;
  name: string;
  inviteToken: string;
  createdBy: ObjectId;
  createdAt: Date;
  members: Member[];
  lastSplit?: { mode: SplitMode; memberIds: string[] };
};
export type ExpenseDoc = {
  _id: ObjectId;
  groupId: ObjectId;
  clientId: string;
  description: string;
  category: string;
  amount: number;
  date: string; // YYYY-MM-DD
  paidBy: string;
  splitMode: SplitMode;
  splits: (Split & { weight?: number })[];
  receiptUrl?: string;
  note?: string;
  createdBy: string; // memberId
  createdAt: Date;
  updatedBy?: string;
  updatedAt?: Date;
  version: number;
  deletedAt?: Date;
  deletedBy?: string;
};
export type SettlementDoc = {
  _id: ObjectId;
  groupId: ObjectId;
  clientId: string;
  from: string;
  to: string;
  amount: number;
  method: "upi" | "cash" | "other";
  date: string;
  createdBy: string;
  createdAt: Date;
  deletedAt?: Date;
  deletedBy?: string;
};
export type ActivityDoc = {
  _id?: ObjectId;
  groupId: ObjectId;
  kind: "created" | "joined" | "claimed" | "added_member" | "removed_member" | "expense_edited" | "expense_deleted" | "expense_restored" | "settlement_deleted";
  actor: string; // memberId
  subject?: string; // memberId or text
  text?: string;
  createdAt: Date;
};

export async function collections() {
  const db = await getDb();
  return {
    users: db.collection<UserDoc>("users"),
    groups: db.collection<GroupDoc>("groups"),
    expenses: db.collection<ExpenseDoc>("expenses"),
    settlements: db.collection<SettlementDoc>("settlements"),
    activity: db.collection<ActivityDoc>("activity"),
  };
}

export function parseId(id: string): ObjectId | null {
  return ObjectId.isValid(id) && /^[a-f0-9]{24}$/i.test(id) ? new ObjectId(id) : null;
}

/** Loads a group the user is an active member of; 404 otherwise (no existence leak). */
export const loadGroupFor = cache(async (user: UserDoc, groupId: string) => {
  const _id = parseId(groupId);
  if (!_id) notFound();
  const { groups } = await collections();
  const group = await groups.findOne({ _id, members: { $elemMatch: { userId: user._id, removed: { $ne: true } } } });
  if (!group) notFound();
  const me = group.members.find((m) => m.userId?.equals(user._id) && !m.removed)!;
  return { group, me };
});

export type ClientMember = { id: string; name: string; color: string; removed: boolean; joined: boolean; isMe: boolean };
export function clientMembers(group: GroupDoc, meId: string): ClientMember[] {
  return group.members.map((m) => ({ id: m.id, name: m.name, color: m.color, removed: !!m.removed, joined: !!m.userId, isMe: m.id === meId }));
}

/** Same check for server actions: returns null instead of throwing notFound. */
export async function memberGroup(user: UserDoc, groupId: string) {
  const _id = parseId(groupId);
  if (!_id) return null;
  const { groups } = await collections();
  const group = await groups.findOne({ _id, members: { $elemMatch: { userId: user._id, removed: { $ne: true } } } });
  if (!group) return null;
  const me = group.members.find((m) => m.userId?.equals(user._id) && !m.removed)!;
  return { group, me };
}

export const CATEGORIES = [
  { key: "food", label: "Food & drinks" },
  { key: "travel", label: "Travel" },
  { key: "stay", label: "Stay" },
  { key: "fuel", label: "Fuel" },
  { key: "groceries", label: "Groceries" },
  { key: "shopping", label: "Shopping" },
  { key: "fun", label: "Fun" },
  { key: "bills", label: "Bills & rent" },
  { key: "other", label: "Other" },
] as const;
export type CategoryKey = (typeof CATEGORIES)[number]["key"];
