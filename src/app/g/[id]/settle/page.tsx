import { requireUser } from "@/lib/session";
import { loadGroupFor, clientMembers, collections } from "@/lib/groups";
import { loadLedger } from "@/lib/ledger";
import { Page, TopBar } from "@/components/ui";
import { SettleForm } from "./settle-form";

export const metadata = { title: "Settle up" };

export default async function Settle({ params, searchParams }: PageProps<"/g/[id]/settle">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/g/${id}/settle`);
  const { group, me } = await loadGroupFor(user, id);
  const { transfers, balances } = await loadLedger(group);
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

  return (
    <Page>
      <TopBar back={`/g/${id}`} title={group.name} />
      <h1 className="display mt-2 text-[2.5rem]">Settle up</h1>
      <SettleForm
        groupId={id}
        groupName={group.name}
        members={clientMembers(group, me.id).filter((m) => !m.removed || (balances.get(m.id) ?? 0) !== 0)}
        meId={me.id}
        upi={upi}
        suggestions={transfers}
        initial={{
          from: str(sp.from) ?? me.id,
          to: str(sp.to) ?? mine?.to ?? "",
          amount: str(sp.amount) ?? (mine ? String(mine.amount / 100) : ""),
        }}
      />
    </Page>
  );
}
