import "server-only";
import type { ObjectId } from "mongodb";
import { collections, type GroupDoc } from "./groups";
import { computeBalances, computeDues, duesByPair } from "./money";

/** Live expenses + settlements and derived balances for a group. */
export async function loadLedger(group: GroupDoc) {
  const { expenses, settlements } = await collections();
  const [ex, st] = await Promise.all([
    expenses.find({ groupId: group._id, deletedAt: { $exists: false } }).sort({ date: -1, createdAt: -1 }).toArray(),
    settlements.find({ groupId: group._id, deletedAt: { $exists: false } }).sort({ date: -1, createdAt: -1 }).toArray(),
  ]);
  const balances = computeBalances(ex, st);
  for (const m of group.members) if (!balances.has(m.id)) balances.set(m.id, 0);
  // Direct dues: everyone pays the person who actually paid each bill. Nothing is combined across people.
  const dues = computeDues(
    ex.map((e) => ({ ...e, id: e._id.toHexString(), createdAt: e.createdAt.getTime() })),
    st.map((s) => ({ ...s, createdAt: s.createdAt.getTime() })),
  );
  const transfers = duesByPair(dues);
  return { expenses: ex, settlements: st, balances, dues, transfers };
}

export async function balanceOf(groupId: ObjectId, memberId: string) {
  const { expenses, settlements } = await collections();
  const [ex, st] = await Promise.all([
    expenses.find({ groupId, deletedAt: { $exists: false }, $or: [{ paidBy: memberId }, { "splits.memberId": memberId }] }).toArray(),
    settlements.find({ groupId, deletedAt: { $exists: false }, $or: [{ from: memberId }, { to: memberId }] }).toArray(),
  ]);
  return computeBalances(ex, st).get(memberId) ?? 0;
}
