import "server-only";
import { collections, type GroupDoc } from "./groups";
import { computeSettlement } from "./settlement";

/** Live expenses + payments, and who needs to pay whom (see lib/settlement.ts). */
export async function loadLedger(group: GroupDoc) {
  const { expenses, settlements } = await collections();
  const [ex, st] = await Promise.all([
    expenses.find({ groupId: group._id, deletedAt: { $exists: false } }).sort({ date: -1, createdAt: -1 }).toArray(),
    settlements.find({ groupId: group._id, deletedAt: { $exists: false } }).sort({ date: -1, createdAt: -1 }).toArray(),
  ]);
  const settlement = computeSettlement(
    ex.map((e) => ({ ...e, id: e._id.toHexString() })),
    st.map((s) => ({ ...s, id: s._id.toHexString() })),
  );
  const balances = settlement.balances;
  for (const m of group.members) if (!balances.has(m.id)) balances.set(m.id, 0);
  return { expenses: ex, settlements: st, balances, settlement };
}
