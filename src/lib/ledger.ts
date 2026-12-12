import "server-only";
import type { ClientSession, ObjectId } from "mongodb";
import { collections, type GroupDoc } from "./groups";
import { getClient } from "./db";
import { computeSettlement } from "./settlement";

/** Live expenses + payments, and the fewest payments that settle the group (see lib/settlement.ts). */
export async function loadLedger(group: GroupDoc, session?: ClientSession) {
  const { expenses, settlements } = await collections();
  const [ex, st] = await Promise.all([
    expenses.find({ groupId: group._id, deletedAt: { $exists: false } }, { session }).sort({ date: -1, createdAt: -1 }).toArray(),
    settlements.find({ groupId: group._id, deletedAt: { $exists: false } }, { session }).sort({ date: -1, createdAt: -1 }).toArray(),
  ]);
  const settlement = computeSettlement(
    ex.map((e) => ({ ...e, id: e._id.toHexString() })),
    st.map((s) => ({ ...s, id: s._id.toHexString() })),
    group.members.map((m) => m.id),
  );
  const balances = settlement.balances;
  for (const m of group.members) if (!balances.has(m.id)) balances.set(m.id, 0);
  return { expenses: ex, settlements: st, balances, settlement };
}

/**
 * Runs `fn` in a transaction that holds this group's ledger lock: every change to a group's money
 * (bills, payments, people leaving) bumps the same counter on the group first, so two changes at
 * the same moment can't both act on stale numbers. MongoDB makes the second one retry, and on
 * retry `fn` runs again and sees the first one's result.
 * `fn` gets the session (pass it to every read and write) and the group as it is now.
 */
export async function withLedgerLock<T>(groupId: ObjectId, fn: (session: ClientSession, group: GroupDoc) => Promise<T>): Promise<T> {
  const client = await getClient();
  const { groups } = await collections();
  const session = client.startSession();
  try {
    let out: T | undefined;
    await session.withTransaction(async () => {
      const group = await groups.findOneAndUpdate({ _id: groupId }, { $inc: { ledgerSeq: 1 } }, { session, returnDocument: "after" });
      if (!group) throw new Error("Group not found");
      out = await fn(session, group);
    });
    return out as T;
  } finally {
    await session.endSession();
  }
}
