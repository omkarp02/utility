import Link from "next/link";
import { Archive, Plus, UserRound, ArrowUpRight } from "lucide-react";
import { Orbit } from "@/components/orbit";
import { requireUser } from "@/lib/session";
import { collections, withPictures, isTracker, type GroupDoc, type Member } from "@/lib/groups";
import { loadLedger } from "@/lib/ledger";
import { summaryFor } from "@/lib/settlement";
import { Page, Avatar } from "@/components/ui";
import { formatINR } from "@/lib/money";

export const metadata = { title: "Your groups" };

export default async function Groups() {
  const user = await requireUser("/groups");
  const { groups } = await collections();
  const list = await groups
    .find({ deletedAt: { $exists: false }, members: { $elemMatch: { userId: user._id, removed: { $ne: true } } } })
    .sort({ createdAt: -1 })
    .toArray();
  await withPictures(list);
  const rows = await Promise.all(
    list.map(async (g) => {
      const me = g.members.find((m) => m.userId?.equals(user._id))!;
      const { settlement, expenses } = await loadLedger(g);
      const tracker = isTracker(g);
      // What you pay and get after netting each person. A group's single net balance hid debts
      // whenever you were owed more than you owed (you'd see "You owe ₹0").
      const s = tracker ? { owe: 0, owed: 0 } : summaryFor(settlement, me.id);
      // Spend trackers have no balances: show what went out instead.
      return { g, tracker, owe: s.owe, owed: s.owed, mine: s.owed - s.owe, total: expenses.reduce((a, e) => a + e.amount, 0), count: expenses.length, people: g.members.filter((m) => !m.removed), archived: !!me.archived };
    }),
  );
  const current = rows.filter((r) => !r.archived);
  const archived = rows.filter((r) => r.archived);
  const owed = rows.reduce((a, r) => a + r.owed, 0);
  const owe = rows.reduce((a, r) => a + r.owe, 0);

  return (
    <Page>
      <header className="flex h-14 items-center justify-between">
        <span className="display text-[1.7rem] text-brand">tab</span>
        <Link href="/me" className="flex items-center gap-2 rounded-full bg-card py-1 pl-1 pr-3 text-sm font-semibold shadow-[var(--shadow-card)] hover:text-brand" aria-label="Your profile">
          <Avatar name={user.name} color={user.color} picture={user.picture} size={30} />
          {user.name.split(" ")[0]}
        </Link>
      </header>
      {rows.length === 0 ? null : owed === 0 && owe === 0 ? (
        <section className="card mt-3 p-5">
          <h1 className="display text-[2rem] leading-tight">You&apos;re all square</h1>
          <p className="mt-1 text-[0.9rem] text-ink-2">Nobody owes you and you owe nobody, across all your groups.</p>
        </section>
      ) : (
        <section className="card mt-3 grid grid-cols-2 divide-x divide-line p-0" aria-label="Your balance">
          <h1 className="sr-only">Your balance</h1>
          <div className="p-5">
            <p className="inline-flex rounded-full bg-owed-bg px-2.5 py-0.5 text-[0.8rem] font-semibold text-owed">You get back</p>
            <p className="display num mt-2 text-[1.75rem] leading-none">{formatINR(owed)}</p>
          </div>
          <div className="p-5">
            <p className="inline-flex rounded-full bg-owe-bg px-2.5 py-0.5 text-[0.8rem] font-semibold text-owe">You owe</p>
            <p className="display num mt-2 text-[1.75rem] leading-none">{formatINR(owe)}</p>
          </div>
        </section>
      )}

      {rows.length === 0 ? (
        <section className="mt-10 rise">
          <h1 className="display text-[2.5rem]">No groups yet</h1>
          <p className="mt-3 max-w-[38ch] text-ink-2">
            Make one for your next trip, your flat, or the Friday lunch crew. If a friend already made one, open the link they sent.
          </p>
          <Link href="/groups/new" className="btn btn-ink mt-8">
            <Plus className="size-5" /> New group
          </Link>
        </section>
      ) : (
        <>
          <h2 className="display mt-7 text-[1.35rem]">Your groups</h2>
          <ul className="mt-3 space-y-3">
            {current.map((r) => <GroupRow key={r.g._id.toHexString()} {...r} />)}
          </ul>
          {current.length === 0 ? <p className="py-6 text-sm text-muted">All your groups are archived.</p> : null}
          <Link href="/groups/new" className="btn btn-ghost mt-6 w-full">
            <Plus className="size-5" /> New group
          </Link>
          {archived.length ? (
            <details className="mt-10">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-muted">
                <Archive className="size-4" /> Archived ({archived.length})
              </summary>
              <ul className="mt-3 space-y-3 opacity-80">
                {archived.map((r) => <GroupRow key={r.g._id.toHexString()} {...r} />)}
              </ul>
            </details>
          ) : null}
        </>
      )}
      {rows.length === 0 ? null : (
        <Link href="/me" className="mt-10 flex items-center gap-2 text-sm font-medium text-muted hover:text-brand"><UserRound className="size-4" /> Profile, UPI ID and appearance</Link>
      )}
    </Page>
  );
}

function GroupRow({ g, owe, owed, count, people, tracker, total }: { g: GroupDoc; owe: number; owed: number; count: number; people: Member[]; tracker: boolean; total: number }) {
  const mine = owed - owe;
  return (
    <li>
      <Link href={`/g/${g._id}`} className="card flex items-center gap-3 p-5 transition-transform active:scale-[0.99]">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[0.95rem] font-semibold text-ink-2">
            <span className="truncate">{g.name}</span>
            {tracker ? <span className="shrink-0 rounded-full bg-brand-soft px-2 py-0.5 text-[0.7rem] font-semibold text-brand">Tracker</span> : null}
          </div>
          {tracker ? (
            <div className="display num mt-1 text-[1.65rem] leading-none text-ink">{formatINR(total)}</div>
          ) : owe === 0 && owed === 0 ? (
            <div className="display mt-1 text-[1.5rem] leading-none text-ink">All square</div>
          ) : owe && owed ? (
            <div className="mt-1 flex items-baseline gap-3 leading-none">
              <span className="display num text-[1.35rem] text-owe">{formatINR(owe)}</span>
              <span className="display num text-[1.35rem] text-owed">{formatINR(owed)}</span>
            </div>
          ) : (
            <div className={`display num mt-1 text-[1.65rem] leading-none ${mine > 0 ? "text-owed" : "text-owe"}`}>{formatINR(Math.abs(mine))}</div>
          )}
          <div className="mt-2.5 flex items-center gap-1 text-[0.8rem] text-muted">
            {tracker ? "spent · " : owe && owed ? "you owe · you get back · " : owed ? "you get back · " : owe ? "you owe · " : ""}{people.length} people · {count} {count === 1 ? (tracker ? "spend" : "bill") : tracker ? "spends" : "bills"}
            <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
          </div>
        </div>
        <div className="w-[96px] shrink-0"><Orbit faces={people} size={96} base={24} /></div>
      </Link>
    </li>
  );
}
