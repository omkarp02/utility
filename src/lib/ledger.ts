import "server-only";
import type { ObjectId } from "mongodb";
import { collections, type GroupDoc } from "./groups";
import { computeBalances, simplifyDebts } from "./money";

/** Live expenses + settlements and derived balances for a group. */
export async function loadLedger(group: GroupDoc) {
  const { expenses, settlements } = await collections();
  const [ex, st] = await Promise.all([
    expenses.find({ groupId: group._id, deletedAt: { $exists: false } }).sort({ date: -1, createdAt: -1 }).toArray(),
    settlements.find({ groupId: group._id, deletedAt: { $exists: false } }).sort({ date: -1, createdAt: -1 }).toArray(),
  ]);
  const balances = computeBalances(ex, st);
  for (const m of group.members) if (!balances.has(m.id)) balances.set(m.id, 0);
  const transfers = simplifyDebts(balances, group.members.map((m) => m.id));
  return { expenses: ex, settlements: st, balances, transfers };
}

export async function balanceOf(groupId: ObjectId, memberId: string) {
  const { expenses, settlements } = await collections();
  const [ex, st] = await Promise.all([
    expenses.find({ groupId, deletedAt: { $exists: false }, $or: [{ paidBy: memberId }, { "splits.memberId": memberId }] }).toArray(),
    settlements.find({ groupId, deletedAt: { $exists: false }, $or: [{ from: memberId }, { to: memberId }] }).toArray(),
  ]);
  return computeBalances(ex, st).get(memberId) ?? 0;
}
