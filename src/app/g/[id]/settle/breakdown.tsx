import Link from "next/link";
import type { WithId } from "mongodb";
import { formatINR } from "@/lib/money";
import { dayLabel } from "@/components/ui";
import type { ExpenseDoc, Member, SettlementDoc } from "@/lib/groups";

type Line = { key: string; href: string; title: string; sub: string; amount: number; note: string };

/**
 * Your balance in this group, bill by bill: every bill you paid or had a share in, and every
 * payment you sent or received. The lines add up exactly to what you owe or get back overall.
 */
export function BalanceBreakdown({ groupId, meId, members, expenses, settlements }: {
  groupId: string; meId: string; members: Member[];
  expenses: WithId<ExpenseDoc>[]; settlements: WithId<SettlementDoc>[];
}) {
  const byId = new Map(members.map((m) => [m.id, m]));
  const nm = (id: string) => (id === meId ? "You" : byId.get(id)?.name ?? "Someone");
  const ways = (n: number) => `split ${n} ${n === 1 ? "way" : "ways"}`;

  const paid: Line[] = [];
  const others: Line[] = [];
  for (const e of expenses) {
    const share = e.splits.find((s) => s.memberId === meId)?.amount ?? 0;
    const href = `/g/${groupId}/e/${e._id.toHexString()}`;
    if (e.paidBy === meId) {
      paid.push({
        key: e._id.toHexString(), href, title: e.description,
        sub: `${dayLabel(e.date)} · you paid ${formatINR(e.amount)} · ${ways(e.splits.length)}${share ? ` · your share ${formatINR(share)}` : " · you weren't in it"}`,
        amount: e.amount - share, note: "others owe you",
      });
    } else if (share) {
      others.push({
        key: e._id.toHexString(), href, title: e.description,
        sub: `${dayLabel(e.date)} · ${nm(e.paidBy)} paid ${formatINR(e.amount)} · ${ways(e.splits.length)}`,
        amount: -share, note: "your share",
      });
    }
  }
  const pays: Line[] = settlements
    .filter((s) => s.from === meId || s.to === meId)
    .map((s) => ({
      key: s._id.toHexString(), href: `/g/${groupId}/s/${s._id.toHexString()}`,
      title: s.from === meId ? `You paid ${nm(s.to)}` : `${nm(s.from)} paid you`,
      sub: `${dayLabel(s.date)} · ${s.method === "upi" ? "UPI" : s.method === "cash" ? "Cash" : "Other"}`,
      amount: s.from === meId ? s.amount : -s.amount,
      note: s.from === meId ? "already paid" : "already received",
    }));

  const sum = (l: Line[]) => l.reduce((a, x) => a + x.amount, 0);
  const total = sum(paid) + sum(others) + sum(pays);
  const signed = (v: number) => (v > 0 ? `+${formatINR(v)}` : v < 0 ? `−${formatINR(-v)}` : formatINR(0));

  const block = (title: string, hint: string, lines: Line[]) =>
    lines.length ? (
      <section className="mt-5" aria-label={title}>
        <h3 className="flex items-baseline justify-between gap-3">
          <span className="text-[0.95rem] font-semibold">{title} <span className="font-normal text-muted">({lines.length})</span></span>
          <span className={`num font-semibold ${sum(lines) >= 0 ? "text-owed" : "text-owe"}`}>{signed(sum(lines))}</span>
        </h3>
        <p className="text-[0.8rem] text-muted">{hint}</p>
        <ul className="card mt-2 divide-y divide-line">
          {lines.map((l) => (
            <li key={l.key}>
              <Link href={l.href} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink">{l.title}</span>
                  <span className="block text-[0.8rem] leading-snug text-muted">{l.sub}</span>
                </div>
                <div className="shrink-0 text-right">
                  <span className={`num block font-semibold ${l.amount >= 0 ? "text-owed" : "text-owe"}`}>{signed(l.amount)}</span>
                  <span className="block text-[0.72rem] text-muted">{l.note}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <section className="mt-10" aria-labelledby="bd-h">
      <h2 id="bd-h" className="display text-[1.25rem]">Where your total comes from</h2>
      <p className="mt-1 text-sm text-muted">Every bill and payment that involves you. Plus means money coming to you, minus means money you owe.</p>
      {block("Bills you paid", "What you paid minus your own share: the rest is owed to you.", paid)}
      {block("Bills others paid", "Your share of each.", others)}
      {block("Payments", "Money already sent or received.", pays)}
      {paid.length + others.length + pays.length === 0 ? <p className="mt-4 text-ink-2">No bills involve you yet.</p> : null}
      <div className="mt-4 flex items-center justify-between gap-4 rounded-[18px] bg-brand-soft px-5 py-4">
        <div>
          <span className="block font-semibold text-ink">Your total</span>
          <span className="text-[0.82rem] text-ink-2">{total > 0 ? "You get back overall" : total < 0 ? "You owe overall" : "You're settled"}</span>
        </div>
        <span className={`display num whitespace-nowrap text-[1.5rem] ${total > 0 ? "text-owed" : total < 0 ? "text-owe" : ""}`}>{formatINR(Math.abs(total))}</span>
      </div>
    </section>
  );
}
