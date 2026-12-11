import Link from "next/link";
import { requireUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { loadGroupFor, clientMembers, collections, isTracker, parseId } from "@/lib/groups";
import { formatINR } from "@/lib/money";
import { loadLedger } from "@/lib/ledger";
import { Page, TopBar, Avatar, dayLabel } from "@/components/ui";
import { PayForm, type PayLine } from "./settle-form";

export const metadata = { title: "Pay" };

/**
 * Pay one person: everything `from` owes `to`, bill by bill, with one total.
 * ?to=<member>            you pay them (default from = you)
 * ?from=<member>          they pay you (you record money you received)
 * ?e=<bill>               only that bill
 * no params               pick who to pay
 */
export default async function Settle({ params, searchParams }: PageProps<"/g/[id]/settle">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/g/${id}/settle`);
  const { group, me } = await loadGroupFor(user, id);
  if (isTracker(group)) redirect(`/g/${id}`); // nothing to settle in a spend tracker
  const { expenses, dues, transfers } = await loadLedger(group);
  const members = clientMembers(group, me.id);
  const byId = new Map(members.map((m) => [m.id, m]));
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);

  const billId = str(sp.e);
  const bill = billId && parseId(billId) ? expenses.find((x) => x._id.toHexString() === billId) : undefined;
  let fromId = str(sp.from) ?? me.id;
  let toId = str(sp.to) ?? (bill ? bill.paidBy : undefined);
  if (bill && !str(sp.to)) toId = bill.paidBy;
  // You can only pay or be paid: one side is always you.
  if (fromId !== me.id && toId && toId !== me.id) fromId = me.id;
  if (fromId !== me.id) toId = me.id;
  const from = byId.get(fromId);
  const to = toId ? byId.get(toId) : undefined;

  if (!from || !to || from.id === to.id) {
    const mine = transfers.filter((t) => t.from === me.id || t.to === me.id);
    return (
      <Page>
        <TopBar back={`/g/${id}`} title="Settle up" />
        {mine.length === 0 ? (
          <p className="mt-8 text-center text-ink-2">You&apos;re all square in this group.</p>
        ) : (
          <ul className="mt-6 space-y-2.5">
            {mine.map((t) => {
              const iPay = t.from === me.id;
              const other = byId.get(iPay ? t.to : t.from);
              if (!other) return null;
              return (
                <li key={t.from + t.to}>
                  <Link href={`/g/${id}/settle?${iPay ? `to=${t.to}` : `from=${t.from}`}`} className="card flex items-center gap-3 px-4 py-3">
                    <Avatar name={other.name} color={other.color} picture={other.picture} size={40} />
                    <div className="min-w-0 flex-1 text-[0.9rem] text-ink-2">
                      {iPay ? <>You pay <strong className="font-semibold text-ink">{other.name}</strong></> : <><strong className="font-semibold text-ink">{other.name}</strong> pays you</>}
                      <div className={`num text-[1.15rem] font-bold ${iPay ? "text-owe" : "text-owed"}`}>{formatINR(t.amount)}</div>
                    </div>
                    <span className="btn btn-ink btn-sm shrink-0">{iPay ? "Pay" : "View"}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Page>
    );
  }

  const exById = new Map(expenses.map((x) => [x._id.toHexString(), x]));
  const mineDues = dues.filter((d) => d.from === from.id && d.to === to.id && (!bill || d.expenseId === billId));
  const lines: PayLine[] = mineDues.map((d) => {
    const x = d.expenseId ? exById.get(d.expenseId) : undefined;
    if (!x) return { label: "Paid too much earlier", sub: "Money to give back", amount: d.amount };
    const share = x.splits.find((s) => s.memberId === from.id)?.amount ?? d.amount;
    return {
      label: x.description,
      sub: `${dayLabel(x.date)}${share !== d.amount ? ` · ${formatINR(share - d.amount)} of ${formatINR(share)} already paid` : ""}`,
      amount: d.amount,
      href: `/g/${id}/e/${d.expenseId}`,
    };
  });
  const total = mineDues.reduce((a, d) => a + d.amount, 0);
  const back = bill ? `/g/${id}/e/${billId}` : `/g/${id}`;

  let upi: string | undefined;
  const payee = group.members.find((m) => m.id === to.id);
  if (payee?.userId) upi = (await (await collections()).users.findOne({ _id: payee.userId }, { projection: { upiId: 1 } }))?.upiId;

  return (
    <Page>
      <TopBar back={back} title={from.id === me.id ? "Pay" : "Record payment"} />
      {total <= 0 ? (
        <p className="mt-8 text-center text-ink-2">
          {from.id === me.id ? `Nothing left to pay ${to.name}.` : `${from.name} doesn't owe you anything.`}{" "}
          <Link href={back} className="font-semibold text-brand">Go back</Link>
        </p>
      ) : (
        <PayForm
          key={`${from.id}-${to.id}-${billId ?? ""}-${total}`}
          groupId={id}
          groupName={group.name}
          meId={me.id}
          from={from}
          to={to}
          upi={upi}
          lines={lines}
          total={total}
          billId={bill ? billId : undefined}
          back={back}
        />
      )}
    </Page>
  );
}
