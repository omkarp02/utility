import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, Check, Repeat } from "lucide-react";
import { requireUser } from "@/lib/session";
import { loadGroupFor, collections, isTracker, type Member } from "@/lib/groups";
import { formatINR } from "@/lib/money";
import { loadLedger } from "@/lib/ledger";
import { between, pairKey } from "@/lib/settlement";
import { Page, TopBar, Avatar, dayLabel } from "@/components/ui";
import { RecordForm } from "../settle-form";

export const metadata = { title: "Settlement" };

/** Everything between you and one person, and how it nets to one amount. */
export default async function SettleWith({ params }: PageProps<"/g/[id]/settle/[mid]">) {
  const { id, mid } = await params;
  const user = await requireUser(`/g/${id}/settle/${mid}`);
  const { group, me } = await loadGroupFor(user, id);
  if (isTracker(group)) redirect(`/g/${id}`);
  const o = group.members.find((m) => m.id === mid);
  if (!o || o.id === me.id) notFound();
  const { expenses, settlements, settlement } = await loadLedger(group);
  const byId = new Map<string, Member>(group.members.map((m) => [m.id, m]));
  const first = (m?: Member) => (m ? m.name.split(" ")[0] : "Someone");
  const oName = first(o);

  const p = settlement.pairs.get(pairKey(me.id, o.id));
  const iAmA = p ? p.a === me.id : true;
  const iOweBills = p ? (iAmA ? p.aOwesB : p.bOwesA) : [];
  const theyOweBills = p ? (iAmA ? p.bOwesA : p.aOwesB) : [];
  const iPaid = p ? (iAmA ? p.aPaidB : p.bPaidA) : [];
  const theyPaid = p ? (iAmA ? p.bPaidA : p.aPaidB) : [];
  const sum = (l: { amount: number }[]) => l.reduce((a, x) => a + x.amount, 0);
  const [gIOwe, gTheyOwe, gIPaid, gTheyPaid] = [sum(iOweBills), sum(theyOweBills), sum(iPaid), sum(theyPaid)];
  const pairNet = gIOwe - gTheyOwe - gIPaid + gTheyPaid; // + means I owe them
  const edge = between(settlement, me.id, o.id);
  const loopCut = edge ? edge.pairNet - edge.amount : 0;
  const final = edge ? (edge.from === me.id ? edge.amount : -edge.amount) : 0; // + means I pay them
  const iPay = final > 0;

  const exById = new Map(expenses.map((e) => [e._id.toHexString(), e]));
  const stById = new Map(settlements.map((s) => [s._id.toHexString(), s]));
  const loopText = (path: string[]) => {
    // Start the loop at whoever pays on this edge, so it reads "you owe X, X owes Y, Y owes you".
    const start = path.indexOf(edge!.from);
    const r = [...path.slice(start), ...path.slice(0, start)];
    return r.map((x, i) => `${x === me.id ? "you" : first(byId.get(x))} ${x === me.id ? "owe" : "owes"} ${r[(i + 1) % r.length] === me.id ? "you" : first(byId.get(r[(i + 1) % r.length]))}`).join(", ");
  };

  let upi: string | undefined;
  if (iPay && o.userId) upi = (await (await collections()).users.findOne({ _id: o.userId }, { projection: { upiId: 1 } }))?.upiId ?? undefined;

  const row = (label: React.ReactNode, amount: string, tone = "") => (
    <div className="flex items-baseline justify-between gap-4 px-5 py-3">
      <span className="text-[0.92rem] text-ink-2">{label}</span>
      <span className={`num shrink-0 font-semibold ${tone}`}>{amount}</span>
    </div>
  );
  const billList = (title: string, list: { billId: string; amount: number }[], whose: string) =>
    list.length ? (
      <section className="mt-6" aria-label={title}>
        <h3 className="flex items-baseline justify-between text-[0.95rem] font-semibold">
          <span>{title}</span><span className="num">{formatINR(sum(list))}</span>
        </h3>
        <ul className="card mt-2 divide-y divide-line">
          {list.map((l) => {
            const e = exById.get(l.billId);
            return (
              <li key={l.billId}>
                <Link href={`/g/${id}/e/${l.billId}`} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{e?.description ?? "Bill"}</span>
                    <span className="text-[0.8rem] text-muted">{e ? `${dayLabel(e.date)} · ${formatINR(e.amount)} bill · ${whose}` : ""}</span>
                  </div>
                  <span className="num shrink-0 font-semibold">{formatINR(l.amount)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    ) : null;

  return (
    <Page>
      <TopBar back={`/g/${id}/settle`} title="Settlement" />
      <section className="mt-3 flex flex-col items-center text-center">
        <div className="flex items-center gap-3">
          <Avatar name={iPay || final === 0 ? me.name : o.name} color={iPay || final === 0 ? me.color : o.color} picture={iPay || final === 0 ? byId.get(me.id)?.picture : o.picture} size={56} />
          <ArrowRight className="size-5 text-muted" aria-hidden />
          <Avatar name={iPay || final === 0 ? o.name : me.name} color={iPay || final === 0 ? o.color : me.color} picture={iPay || final === 0 ? o.picture : byId.get(me.id)?.picture} size={56} />
        </div>
        <p className="mt-3 text-ink-2">
          {final === 0 ? <>You and <strong className="font-semibold text-ink">{o.name}</strong> are settled</> : iPay ? <>You pay <strong className="font-semibold text-ink">{o.name}</strong></> : <><strong className="font-semibold text-ink">{o.name}</strong> pays you</>}
        </p>
        <p className={`display num mt-1 text-[2.6rem] leading-none ${final === 0 ? "text-owed" : iPay ? "text-owe" : "text-owed"}`}>{final === 0 ? <Check className="mx-auto size-10" aria-label="settled" /> : formatINR(Math.abs(final))}</p>
      </section>

      {!p ? (
        <p className="mt-8 text-center text-ink-2">You and {oName} haven&apos;t shared any bills yet.</p>
      ) : (
        <>
          <section className="card mt-6 divide-y divide-line overflow-hidden" aria-label="How it adds up">
            {row(<>Amount you owe {oName} <span className="text-muted">({iOweBills.length} {iOweBills.length === 1 ? "bill" : "bills"})</span></>, formatINR(gIOwe))}
            {row(<>Amount {oName} owes you <span className="text-muted">({theyOweBills.length} {theyOweBills.length === 1 ? "bill" : "bills"})</span></>, formatINR(gTheyOwe))}
            {gIPaid ? row(<>You already paid {oName}</>, formatINR(gIPaid)) : null}
            {gTheyPaid ? row(<>{oName} already paid you</>, formatINR(gTheyPaid)) : null}
            {loopCut > 0 ? row(<span className="font-semibold text-ink">Net between you two</span>, `${pairNet > 0 ? `You → ${oName}` : `${oName} → you`} ${formatINR(Math.abs(pairNet))}`, "text-ink") : null}
            {loopCut > 0
              ? edge!.loops.map((l, i) => (
                  <div key={i} className="flex gap-3 bg-paper px-5 py-3">
                    <Repeat className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                    <div className="min-w-0 flex-1 text-[0.85rem] text-ink-2">
                      <span className="font-semibold text-ink">Loop cancelled</span>: {loopText(l.path)}. Passing {formatINR(l.amount)} round the loop changes nobody&apos;s total, so it&apos;s dropped.
                    </div>
                    <span className="num shrink-0 font-semibold">−{formatINR(l.amount)}</span>
                  </div>
                ))
              : null}
            <div className="flex items-center justify-between gap-4 bg-brand-soft px-5 py-4">
              <div>
                <span className="block font-semibold text-ink">Net settlement</span>
                <span className="text-[0.82rem] text-ink-2">{final === 0 ? "Nothing to pay" : iPay ? `You pay ${oName}` : `${oName} pays you`}</span>
              </div>
              <span className={`display num whitespace-nowrap text-[1.5rem] ${final === 0 ? "" : iPay ? "text-owe" : "text-owed"}`}>{formatINR(Math.abs(final))}</span>
            </div>
          </section>

          {final !== 0 ? (
            <RecordForm
              key={`${final}`}
              groupId={id}
              groupName={group.name}
              from={iPay ? { id: me.id, name: me.name } : { id: o.id, name: o.name }}
              to={iPay ? { id: o.id, name: o.name } : { id: me.id, name: me.name }}
              iPay={iPay}
              upi={upi}
              due={Math.abs(final)}
            />
          ) : null}

          <h2 className="display mt-10 text-[1.25rem]">Where it comes from</h2>
          {billList(`Bills ${oName} paid · your share`, iOweBills, "your share")}
          {billList(`Bills you paid · ${oName}'s share`, theyOweBills, `${oName}'s share`)}
          {iPaid.length + theyPaid.length ? (
            <section className="mt-6" aria-label="Payments">
              <h3 className="text-[0.95rem] font-semibold">Payments between you</h3>
              <ul className="card mt-2 divide-y divide-line">
                {[...iPaid.map((x) => ({ ...x, mine: true })), ...theyPaid.map((x) => ({ ...x, mine: false }))].map((x) => {
                  const s = stById.get(x.paymentId);
                  return (
                    <li key={x.paymentId}>
                      <Link href={`/g/${id}/s/${x.paymentId}`} className="flex items-center gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <span className="block font-medium">{x.mine ? `You paid ${oName}` : `${oName} paid you`}</span>
                          <span className="text-[0.8rem] text-muted">{s ? `${dayLabel(s.date)} · ${s.method === "upi" ? "UPI" : s.method === "cash" ? "Cash" : "Other"}` : ""}</span>
                        </div>
                        <span className="num shrink-0 font-semibold">{formatINR(x.amount)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </Page>
  );
}
