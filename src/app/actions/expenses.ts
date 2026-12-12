"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MongoServerError } from "mongodb";
import { loadLedger } from "@/lib/ledger";
import { type Settlement } from "@/lib/settlement";
import { collections, memberGroup, parseId, isTracker, CATEGORIES, type ExpenseDoc, type SettlementDoc, canEditExpense } from "@/lib/groups";
import { requireUser } from "@/lib/session";
import { computeSplits, effectOn, formatINR, parseAmount, SplitError } from "@/lib/money";
import type { GroupDoc } from "@/lib/groups";
import { ObjectId } from "mongodb";

/** What `from` must pay `to` right now (0 if nothing, or if it runs the other way). */
function settlementBetween(s: Settlement, from: string, to: string) {
  return s.plan.find((t) => t.from === from && t.to === to)?.amount ?? 0;
}

export type SaveResult = { error?: string; id?: string; conflict?: boolean };

const ExpenseInput = z.object({
  clientId: z.string().min(8).max(64),
  expenseId: z.string().optional(),
  version: z.number().int().optional(),
  description: z.string().trim().min(1, "What was it for?").max(80, "Keep the description short"),
  category: z.enum(CATEGORIES.map((c) => c.key) as [string, ...string[]]),
  amount: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  paidBy: z.string().min(1),
  mode: z.enum(["equal", "exact", "shares"]),
  participants: z.array(z.object({ memberId: z.string(), value: z.string().optional() })).max(50),
  receiptUrl: z.string().url().optional().or(z.literal("")),
  note: z.string().trim().max(300).optional(),
});

/** Someone who left the group can't have their balance changed; returns their name if it would be. */
function touchesFormerMember(group: GroupDoc, before: { paidBy: string; amount: number; splits: { memberId: string; amount: number }[] } | null, after: { paidBy: string; amount: number; splits: { memberId: string; amount: number }[] } | null): string | null {
  if (isTracker(group)) return null; // no balances in a spend tracker
  for (const m of group.members) {
    if (!m.removed) continue;
    const was = before ? effectOn(before, m.id) : 0;
    const now = after ? effectOn(after, m.id) : 0;
    if (was !== now) return m.name;
  }
  return null;
}

const leftMsg = (name: string) => `${name} has left the group, so their part can't change. Ask the group creator to add them back first.`;

function isOurBlob(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

export async function saveExpense(groupId: string, raw: unknown): Promise<SaveResult> {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  if (!ctx) return { error: "You're not in this group anymore." };
  const parsed = ExpenseInput.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const input = parsed.data;
  const { group, me } = ctx;
  const { expenses, activity } = await collections();

  const amount = parseAmount(input.amount);
  if (amount === null || amount <= 0) return { error: "Enter a valid amount" };
  if (amount > 10_00_00_000_00) return { error: "That amount is too large" };

  let existing: ExpenseDoc | null = null;
  if (input.expenseId) {
    const _id = parseId(input.expenseId);
    if (!_id) return { error: "Expense not found" };
    existing = await expenses.findOne({ _id, groupId: group._id, deletedAt: { $exists: false } });
    if (!existing) return { error: "This expense was deleted." };
    if (!canEditExpense(group, existing, me.id)) return { error: "Only the person who added this bill can edit it." };
  }

  // Members allowed in this expense: active ones, plus anyone already on it (even if removed since).
  const allowed = new Set(group.members.filter((m) => !m.removed).map((m) => m.id));
  if (existing) {
    allowed.add(existing.paidBy);
    existing.splits.forEach((s) => allowed.add(s.memberId));
  }
  if (!allowed.has(input.paidBy)) return { error: "The payer isn't in this group" };
  if (input.participants.some((p) => !allowed.has(p.memberId))) return { error: "Someone in the split isn't in this group" };

  if (isTracker(group) && input.mode !== "equal") return { error: "Spend trackers only note who was there." };
  // Recompute splits on the server; never trust client numbers.
  let splits;
  try {
    const people = input.participants.map((p) => ({
      memberId: p.memberId,
      value:
        input.mode === "exact"
          ? (parseAmount(p.value || "0") ?? NaN)
          : input.mode === "shares"
            ? Number(p.value || "0")
            : undefined,
    }));
    if (people.some((p) => p.value !== undefined && Number.isNaN(p.value))) return { error: "Check the amounts in the split" };
    splits = computeSplits(amount, input.mode, people);
  } catch (e) {
    if (e instanceof SplitError) return { error: e.message };
    throw e;
  }
  const withWeights = splits.map((s) => ({
    ...s,
    ...(input.mode === "shares" ? { weight: Number(input.participants.find((p) => p.memberId === s.memberId)?.value) } : {}),
  }));

  const former = touchesFormerMember(group, existing, { paidBy: input.paidBy, amount, splits });
  if (former) return { error: leftMsg(former) };

  const receiptUrl = input.receiptUrl || undefined;
  if (receiptUrl && !isOurBlob(receiptUrl)) return { error: "Receipt upload failed, try again" };

  const now = new Date();
  const fields = {
    description: input.description,
    category: input.category,
    amount,
    date: input.date,
    paidBy: input.paidBy,
    splitMode: input.mode,
    splits: withWeights,
    note: input.note || undefined,
  };

  let id: string;
  if (existing) {
    const res = await expenses.updateOne(
      { _id: existing._id, groupId: group._id, version: input.version ?? -1, deletedAt: { $exists: false } },
      {
        $set: { ...fields, updatedBy: me.id, updatedAt: now, ...(receiptUrl ? { receiptUrl } : {}) },
        ...(receiptUrl ? {} : { $unset: { receiptUrl: "" } }),
        $inc: { version: 1 },
      },
    );
    if (res.matchedCount === 0) return { error: "Someone just edited this expense. Reload to see their changes.", conflict: true };
    await activity.insertOne({ groupId: group._id, kind: "expense_edited", actor: me.id, subject: existing._id.toHexString(), text: input.description, createdAt: now });
    id = existing._id.toHexString();
  } else {
    const doc: ExpenseDoc = {
      _id: new ObjectId(),
      groupId: group._id,
      clientId: input.clientId,
      ...fields,
      receiptUrl,
      createdBy: me.id,
      createdAt: now,
      version: 1,
    };
    try {
      await expenses.insertOne(doc);
      id = doc._id.toHexString();
    } catch (e) {
      // Double-submit: same clientId already saved. Treat as success.
      if (e instanceof MongoServerError && e.code === 11000) {
        const dup = await expenses.findOne({ clientId: input.clientId, groupId: group._id });
        if (dup) return { id: dup._id.toHexString() };
      }
      throw e;
    }
  }

  revalidatePath(`/g/${groupId}`, "layout");
  revalidatePath("/groups");
  return { id };
}

export async function deleteExpense(groupId: string, expenseId: string): Promise<SaveResult> {
  return setDeleted(groupId, expenseId, true);
}
export async function restoreExpense(groupId: string, expenseId: string): Promise<SaveResult> {
  return setDeleted(groupId, expenseId, false);
}

async function setDeleted(groupId: string, expenseId: string, del: boolean): Promise<SaveResult> {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  const _id = parseId(expenseId);
  if (!ctx || !_id) return { error: "Not found" };
  const { expenses, activity } = await collections();
  const current = await expenses.findOne({ _id, groupId: ctx.group._id });
  if (!current) return { error: "Not found" };
  if (!!current.deletedAt === del) return { id: expenseId };
  const former = del ? touchesFormerMember(ctx.group, current, null) : touchesFormerMember(ctx.group, null, current);
  if (former) return { error: leftMsg(former) };
  const res = await expenses.updateOne(
    { _id, groupId: ctx.group._id },
    del ? { $set: { deletedAt: new Date(), deletedBy: ctx.me.id }, $inc: { version: 1 } } : { $unset: { deletedAt: "", deletedBy: "" }, $inc: { version: 1 } },
  );
  if (!res.matchedCount) return { error: "Not found" };
  const exp = await expenses.findOne({ _id });
  await activity.insertOne({
    groupId: ctx.group._id,
    kind: del ? "expense_deleted" : "expense_restored",
    actor: ctx.me.id,
    subject: expenseId,
    text: exp?.description,
    createdAt: new Date(),
  });
  revalidatePath(`/g/${groupId}`, "layout");
  revalidatePath("/groups");
  return { id: expenseId };
}

const SettleInput = z.object({
  clientId: z.string().min(8).max(64),
  from: z.string(),
  to: z.string(),
  amount: z.string(),
  method: z.enum(["upi", "cash", "other"]),
});

export async function recordSettlement(groupId: string, raw: unknown): Promise<SaveResult> {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  if (!ctx) return { error: "You're not in this group anymore." };
  if (isTracker(ctx.group)) return { error: "Nobody owes anybody in a spend tracker." };
  const p = SettleInput.safeParse(raw);
  if (!p.success) return { error: "Something's missing" };
  const { from, to, method, clientId } = p.data;
  const ids = new Set(ctx.group.members.map((m) => m.id));
  if (!ids.has(from) || !ids.has(to) || from === to) return { error: "Pick two different people" };
  // You record money you paid or money you received, never a payment between two others.
  if (from !== ctx.me.id && to !== ctx.me.id) return { error: "You can only record payments you made or received." };
  const gone = ctx.group.members.find((m) => m.removed && (m.id === from || m.id === to));
  if (gone) return { error: leftMsg(gone.name) };
  const amount = parseAmount(p.data.amount);
  if (!amount || amount <= 0) return { error: "Enter a valid amount" };

  const { settlements } = await collections();
  // A double-submit of the same form: report the payment that was already saved.
  const dup = await settlements.findOne({ clientId, groupId: ctx.group._id });
  if (dup) return { id: dup._id.toHexString() };
  // Only what's actually due, so a typo can't flip who owes whom.
  const due = settlementBetween((await loadLedger(ctx.group)).settlement, from, to);
  if (!due) return { error: "Nothing is due between you two right now." };
  if (amount > due) return { error: `That's more than the ${formatINR(due)} due. Record ${formatINR(due)} or less.` };

  const now = new Date();
  const doc: SettlementDoc = {
    _id: new ObjectId(),
    groupId: ctx.group._id,
    clientId,
    from,
    to,
    amount,
    method,
    date: new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10),
    createdBy: ctx.me.id,
    createdAt: now,
  };
  try {
    await settlements.insertOne(doc);
  } catch (e) {
    if (!(e instanceof MongoServerError && e.code === 11000)) throw e;
    // Double-submit of the same form: report the payment that was actually saved.
    const dup = await settlements.findOne({ clientId, groupId: ctx.group._id });
    if (!dup) return { error: "Couldn't save that payment. Try again." };
    return { id: dup._id.toHexString() };
  }
  revalidatePath(`/g/${groupId}`, "layout");
  revalidatePath("/groups");
  return { id: doc._id.toHexString() };
}

export async function deleteSettlement(groupId: string, settlementId: string): Promise<SaveResult> {
  const user = await requireUser();
  const ctx = await memberGroup(user, groupId);
  const _id = parseId(settlementId);
  if (!ctx || !_id) return { error: "Not found" };
  const { settlements, activity } = await collections();
  const s0 = await settlements.findOne({ _id, groupId: ctx.group._id, deletedAt: { $exists: false } });
  if (!s0) return { error: "Not found" };
  const gone = ctx.group.members.find((m) => m.removed && (m.id === s0.from || m.id === s0.to));
  if (gone) return { error: leftMsg(gone.name) };
  const res = await settlements.updateOne({ _id, groupId: ctx.group._id, deletedAt: { $exists: false } }, { $set: { deletedAt: new Date(), deletedBy: ctx.me.id } });
  if (!res.matchedCount) return { error: "Not found" };
  await activity.insertOne({ groupId: ctx.group._id, kind: "settlement_deleted", actor: ctx.me.id, subject: settlementId, createdAt: new Date() });
  revalidatePath(`/g/${groupId}`, "layout");
  revalidatePath("/groups");
  return { id: settlementId };
}
