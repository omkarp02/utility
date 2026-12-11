import { requireUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { loadGroupFor, clientMembers, collections, isTracker, parseId } from "@/lib/groups";
import { paiseToInput } from "@/lib/money";
import { loadLedger } from "@/lib/ledger";
import { Page, TopBar } from "@/components/ui";
import { SettleForm } from "./settle-form";

export const metadata = { title: "Settle up" };

export default async function Settle({ params, searchParams }: PageProps<"/g/[id]/settle">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/g/${id}/settle`);
  const { group, me } = await loadGroupFor(user, id);
  if (isTracker(group)) redirect(`/g/${id}`); // nothing to settle in a spend tracker
  const { transfers, balances, dues } = await loadLedger(group);
  const { users } = await collections();
  const ids = group.members.flatMap((m) => (m.userId ? [m.userId] : []));
  const us = await users.find({ _id: { $in: ids } }, { projection: { upiId: 1 } }).toArray();
  const upi: Record<string, string> = {};
  for (const m of group.members) {
    const u = m.userId && us.find((x) => x._id.equals(m.userId!));
    if (u && u.upiId) upi[m.id] = u.upiId;
  }
  const mine = transfers.find((t) => t.from === me.id);
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  // Paying for one bill (from the bill's page): fix who pays whom and default to what's left on it.
  const billId = parseId(str(sp.e) ?? "");
  const billDoc = billId ? await collections().then((c) => c.expenses.findOne({ _id: billId, groupId: group._id, deletedAt: { $exists: false } })) : null;
  const from0 = str(sp.from) ?? me.id;
  const bill = billDoc && billDoc.paidBy !== from0 && billDoc.splits.some((x) => x.memberId === from0) ? { id: billDoc._id.toHexString(), description: billDoc.description } : undefined;
  const billLeft = bill ? dues.filter((d) => d.expenseId === bill.id && d.from === from0).reduce((a, d) => a + d.amount, 0) : 0;

  return (
    <Page>
      <TopBar back={bill ? `/g/${id}/e/${bill.id}` : `/g/${id}`} title={bill ? "Pay" : "Settle up"} />
      <SettleForm
        key={`${str(sp.from) ?? ""}-${str(sp.to) ?? ""}-${str(sp.amount) ?? ""}-${bill?.id ?? ""}`}
        bill={bill}
        groupId={id}
        groupName={group.name}
        members={clientMembers(group, me.id).filter((m) => !m.removed || (balances.get(m.id) ?? 0) !== 0)}
        meId={me.id}
        upi={upi}
        suggestions={transfers}
        initial={{
          from: from0,
          to: bill ? billDoc!.paidBy : (str(sp.to) ?? mine?.to ?? ""),
          amount: bill ? (billLeft ? paiseToInput(billLeft) : "") : (str(sp.amount) ?? (mine ? paiseToInput(mine.amount) : "")),
        }}
      />
    </Page>
  );
}
