import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, Check, Info } from "lucide-react";
import { requireUser } from "@/lib/session";
import { loadGroupFor, collections, isTracker, type Member } from "@/lib/groups";
import { formatINR } from "@/lib/money";
import { loadLedger } from "@/lib/ledger";
import { between, summaryFor } from "@/lib/settlement";
import { Page, TopBar, Avatar, dayLabel } from "@/components/ui";
import { RecordForm } from "../settle-form";
import { BalanceBreakdown } from "../breakdown";

export const metadata = { title: "Settlement" };

/** The payment between you and one person, why it's this person, and every bill behind your total. */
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

  const t = between(settlement, me.id, o.id);
  const iPay = !!t && t.from === me.id;
  const my = summaryFor(settlement, me.id);
  const theirBal = settlement.balances.get(o.id) ?? 0;
  const myBal = settlement.balances.get(me.id) ?? 0;
  const mineAll = iPay ? my.pay : my.get;

  // Bills the two of you actually shared: context for why it's (or isn't) this person.
  const shared = expenses.filter((e) => (e.paidBy === o.id && e.splits.some((s) => s.memberId === me.id)) || (e.paidBy === me.id && e.splits.some((s) => s.memberId === o.id)));

  // Direct dues between the two of you, from shared bills and payments (+ = you owe them).
  let billsDirect = 0;
  for (const e of shared) billsDirect += e.paidBy === o.id ? (e.splits.find((x) => x.memberId === me.id)?.amount ?? 0) : -(e.splits.find((x) => x.memberId === o.id)?.amount ?? 0);
  let paidDirect = 0; // payments between you two, in the same sign as billsDirect (+ = reduces what you owe them)
  for (const st of settlements) {
    if (st.from === me.id && st.to === o.id) paidDirect += st.amount;
    if (st.from === o.id && st.to === me.id) paidDirect -= st.amount;
  }
  const direct = billsDirect - paidDirect;
  const billsThisWay = t ? (iPay ? billsDirect : -billsDirect) : 0;
  const paidThisWay = t ? (iPay ? paidDirect : -paidDirect) : 0;
  const directThisWay = t ? (iPay ? direct : -direct) : 0; // what the shared bills alone say, in this payment's direction
  const combined = t ? t.amount - Math.max(0, directThisWay) : 0; // part that comes from other people's bills
  // Who the "combined" part is really for: the other people on your side of the group's ledger.
  const otherSide = t
    ? group.members
        .filter((m) => m.id !== me.id && m.id !== o.id)
        .map((m) => {
          let d = 0; // + means you owe m directly (or m owes you, when you're the one being paid)
          for (const e of expenses) {
            if (e.paidBy === m.id) d += e.splits.find((x) => x.memberId === me.id)?.amount ?? 0;
            if (e.paidBy === me.id) d -= e.splits.find((x) => x.memberId === m.id)?.amount ?? 0;
          }
          for (const st of settlements) {
            if (st.from === me.id && st.to === m.id) d -= st.amount;
            if (st.from === m.id && st.to === me.id) d += st.amount;
          }
          return { m, d: iPay ? d : -d };
        })
        .filter((x) => x.d > 0)
        .sort((a, b) => b.d - a.d)
    : [];

  let upi: string | undefined;
  if (iPay && o.userId) upi = (await (await collections()).users.findOne({ _id: o.userId }, { projection: { upiId: 1 } }))?.upiId ?? undefined;

  const meM = byId.get(me.id)!;
  const [left, right] = !t || iPay ? [meM, o] : [o, meM];

  return (
    <Page>
      <TopBar back={`/g/${id}/settle`} title="Settlement" />
      <section className="mt-3 flex flex-col items-center text-center">
        <div className="flex items-center gap-3">
          <Avatar name={left.name} color={left.color} picture={left.picture} size={56} />
          <ArrowRight className="size-5 text-muted" aria-hidden />
          <Avatar name={right.name} color={right.color} picture={right.picture} size={56} />
        </div>
        <p className="mt-3 text-ink-2">
          {!t ? <>Nothing to settle with <strong className="font-semibold text-ink">{o.name}</strong></> : iPay ? <>You pay <strong className="font-semibold text-ink">{o.name}</strong></> : <><strong className="font-semibold text-ink">{o.name}</strong> pays you</>}
        </p>
        <p className={`display num mt-1 text-[2.6rem] leading-none ${!t ? "text-owed" : iPay ? "text-owe" : "text-owed"}`}>{t ? formatINR(t.amount) : <Check className="mx-auto size-10" aria-label="nothing to settle" />}</p>
      </section>

      <section className="card mt-6 p-5" aria-labelledby="why-h">
        <h2 id="why-h" className="flex items-center gap-2 font-semibold text-ink"><Info className="size-4 text-brand" aria-hidden /> {t ? `Why ${iPay ? `you pay ${oName}` : `${oName} pays you`}` : "Why there's nothing here"}</h2>
        <ul className="mt-3 space-y-2 text-[0.92rem] leading-snug text-ink-2">
          <li>
            {myBal < 0 ? <>Overall you owe <strong className="num text-ink">{formatINR(-myBal)}</strong> in this group.</> : myBal > 0 ? <>Overall you get back <strong className="num text-ink">{formatINR(myBal)}</strong> in this group.</> : <>You&apos;re settled overall in this group.</>}{" "}
            {myBal ? "Every bill behind that is listed below." : null}
          </li>
          <li>
            {theirBal < 0 ? <>{oName} owes <strong className="num text-ink">{formatINR(-theirBal)}</strong> overall.</> : theirBal > 0 ? <>{oName} gets back <strong className="num text-ink">{formatINR(theirBal)}</strong> overall.</> : <>{oName} is settled overall.</>}
          </li>
          {t && mineAll.length > 1 ? (
            <li>
              To settle the whole group in {settlement.minimal ? "the fewest payments" : "as few payments as possible"}, your {formatINR(iPay ? my.owe : my.owed)} is split:{" "}
              {mineAll.map((x, i) => {
                const other = byId.get(iPay ? x.to : x.from);
                return <span key={i}>{i ? ", " : ""}<strong className="font-semibold text-ink">{first(other)}</strong> <span className="num">{formatINR(x.amount)}</span></span>;
              })}.
            </li>
          ) : t ? (
            <li>{iPay ? `All of what you owe goes to ${oName}.` : `All of what you get back comes from ${oName}.`}</li>
          ) : null}
          {t && !shared.length ? (
            <li>You didn&apos;t share a bill with {oName}. Tab combines everyone&apos;s totals so the group needs fewer payments, so {iPay ? `${oName} collects part of what the group owes them from you` : `part of what ${oName} owes the group comes to you`}.</li>
          ) : null}
          {t && shared.length && combined > 0 ? (
            <li>
              Your bills with {oName} come to <strong className="num text-ink">{formatINR(Math.max(0, billsThisWay))}</strong>
              {paidThisWay !== 0 ? <>, {(paidThisWay > 0) === iPay ? `and you've already paid ${oName}` : `and ${oName} already paid you`} <strong className="num text-ink">{formatINR(Math.abs(paidThisWay))}</strong>, so <strong className="num text-ink">{formatINR(Math.max(0, directThisWay))}</strong> is left from those</> : null}. The other <strong className="num text-ink">{formatINR(combined)}</strong> is {iPay ? "what you owe" : "what's owed to you by"} other people
              {otherSide.length ? <> ({otherSide.map((x, i) => <span key={x.m.id}>{i ? ", " : ""}{first(x.m)} <span className="num">{formatINR(x.d)}</span></span>)})</> : null}
              , combined into this one payment so the group needs fewer payments{iPay ? `. You don't pay them separately.` : "."}
            </li>
          ) : null}
          {!t && (myBal === 0 || theirBal === 0 || Math.sign(myBal) === Math.sign(theirBal)) ? (
            <li>{myBal === 0 ? "You don't owe anything or get anything back." : `You and ${oName} are on the same side (both ${myBal < 0 ? "owe" : "get back"}), so no money moves between you.`}</li>
          ) : !t ? (
            <li>The group plan settles your total with other people instead.</li>
          ) : null}
        </ul>

        {shared.length ? (
          <div className="mt-4 border-t border-line pt-3">
            <p className="text-[0.82rem] font-semibold text-muted">Bills you shared with {oName} ({shared.length})</p>
            <ul className="mt-1.5 space-y-1.5">
              {shared.map((e) => {
                const iPaid = e.paidBy === me.id;
                const share = e.splits.find((s) => s.memberId === (iPaid ? o.id : me.id))?.amount ?? 0;
                return (
                  <li key={e._id.toHexString()}>
                    <Link href={`/g/${id}/e/${e._id.toHexString()}`} className="flex items-center justify-between gap-3 text-[0.88rem]">
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-ink">{e.description}</span>
                        <span className="block text-[0.78rem] text-muted">{dayLabel(e.date)} · {iPaid ? `you paid · ${oName}'s share` : `${oName} paid · your share`}</span>
                      </span>
                      <span className={`num shrink-0 font-semibold ${iPaid ? "text-owed" : "text-owe"}`}>{iPaid ? "+" : "−"}{formatINR(share)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </section>

      {t ? (
        <RecordForm
          key={`${t.from}-${t.to}-${t.amount}`}
          groupId={id}
          groupName={group.name}
          from={iPay ? { id: me.id, name: me.name } : { id: o.id, name: o.name }}
          to={iPay ? { id: o.id, name: o.name } : { id: me.id, name: me.name }}
          iPay={iPay}
          upi={upi}
          due={t.amount}
        />
      ) : null}

      <BalanceBreakdown groupId={id} meId={me.id} members={group.members} expenses={expenses} settlements={settlements} />
    </Page>
  );
}
