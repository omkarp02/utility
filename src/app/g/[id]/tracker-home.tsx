import Link from "next/link";
import { Plus, UserPlus, Crown, Paperclip, ArrowUpRight } from "lucide-react";
import type { ExpenseDoc, GroupDoc, Member } from "@/lib/groups";
import { formatINR } from "@/lib/money";
import { Page, TopBar, Avatar, dayLabel } from "@/components/ui";
import { CategoryArt } from "@/components/category-icon";
import { Orbit } from "@/components/orbit";
import { InviteCard } from "./invite-card";
import { UndoToast } from "./undo-toast";

const PERIODS = [
  { key: "today", label: "Today" },
  { key: "week", label: "7 days" },
  { key: "month", label: "This month" },
  { key: "all", label: "All time" },
] as const;
type Period = (typeof PERIODS)[number]["key"];

const istToday = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
function inPeriod(date: string, p: Period, today: string): boolean {
  if (p === "all") return true;
  if (p === "today") return date === today;
  if (p === "month") return date.slice(0, 7) === today.slice(0, 7);
  const from = new Date(Date.parse(today + "T00:00:00Z") - 6 * 86_400_000).toISOString().slice(0, 10);
  return date >= from && date <= today;
}

/** Home of a spend-tracker group: how much went out, who paid most, and the log. Nobody owes anybody. */
export function TrackerHome({ group, me, expenses, sp, inviteUrl, showInvite }: {
  group: GroupDoc;
  me: Member;
  expenses: ExpenseDoc[];
  sp: Record<string, string | string[] | undefined>;
  inviteUrl: string;
  showInvite: boolean;
}) {
  const id = group._id.toHexString();
  const period: Period = PERIODS.some((p) => p.key === sp.p) ? (sp.p as Period) : "month";
  const by: "paid" | "share" = sp.by === "share" ? "share" : "paid";
  const today = istToday();
  const list = expenses.filter((e) => inPeriod(e.date, period, today)).sort((a, b) => (a.date === b.date ? b.createdAt.getTime() - a.createdAt.getTime() : a.date < b.date ? 1 : -1));
  const active = group.members.filter((m) => !m.removed);
  const byId = new Map(group.members.map((m) => [m.id, m]));
  const who = (mid: string) => (mid === me.id ? "You" : (byId.get(mid)?.name ?? "Someone"));

  const total = list.reduce((a, e) => a + e.amount, 0);
  const stats = new Map<string, { paid: number; count: number; share: number }>();
  for (const m of active) stats.set(m.id, { paid: 0, count: 0, share: 0 });
  for (const e of list) {
    const p = stats.get(e.paidBy) ?? { paid: 0, count: 0, share: 0 };
    p.paid += e.amount;
    p.count += 1;
    stats.set(e.paidBy, p);
    for (const s of e.splits) {
      const x = stats.get(s.memberId) ?? { paid: 0, count: 0, share: 0 };
      x.share += s.amount;
      stats.set(s.memberId, x);
    }
  }
  const ranked = [...stats.entries()]
    .map(([mid, s]) => ({ m: byId.get(mid)!, ...s, value: by === "paid" ? s.paid : s.share }))
    .filter((r) => r.m && (!r.m.removed || r.value > 0))
    .sort((a, b) => b.value - a.value || a.m.name.localeCompare(b.m.name));
  const top = ranked[0]?.value || 1;
  const link = (q: { p?: Period; by?: string }) => {
    const u = new URLSearchParams({ p: q.p ?? period, by: q.by ?? by });
    return `/g/${id}?${u}`;
  };
  const periodWord = period === "today" ? "today" : period === "week" ? "in the last 7 days" : period === "month" ? "this month" : "so far";

  return (
    <Page>
      <TopBar
        back="/groups"
        title={group.name}
        right={
          <Link href={`/g/${id}/people`} aria-label={`Invite & people (${active.length})`} className="grid size-10 place-items-center rounded-full bg-card text-ink shadow-[var(--shadow-card)] hover:text-brand">
            <UserPlus className="size-[18px]" strokeWidth={2} />
          </Link>
        }
      />

      <nav aria-label="Period" className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {PERIODS.map((p) => (
          <Link key={p.key} href={link({ p: p.key })} replace scroll={false} className="chip shrink-0" aria-current={period === p.key ? "page" : undefined} data-on={period === p.key || undefined}>
            {p.label}
          </Link>
        ))}
      </nav>

      <section className="card mt-3 p-5" aria-label="Spending">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="inline-flex rounded-full bg-brand-soft px-2.5 py-0.5 text-[0.8rem] font-semibold text-brand">Spent {periodWord}</p>
            <p className="display num mt-2 text-[2.5rem] leading-none">{formatINR(total)}</p>
            <p className="mt-2 text-[0.82rem] text-muted">
              {list.length} {list.length === 1 ? "spend" : "spends"} · {formatINR(active.length ? Math.round(total / active.length) : 0)} per head
            </p>
          </div>
          <Link href={`/g/${id}/people`} aria-hidden tabIndex={-1} className="w-[124px] shrink-0">
            <Orbit faces={active.slice(0, 6)} size={124} base={30} />
          </Link>
        </div>
      </section>

      {me.archived ? (
        <p className="card mt-5 flex items-center justify-between gap-3 px-5 py-4 text-sm text-ink-2">
          You archived this group.
          <Link href={`/g/${id}/people`} className="font-semibold text-brand link">Unarchive</Link>
        </p>
      ) : null}

      {showInvite ? <InviteCard url={inviteUrl} groupName={group.name} /> : null}

      {total > 0 ? (
      <section className="mt-7" aria-labelledby="rank-h">
        <div className="flex items-center justify-between gap-3">
          <h2 id="rank-h" className="display text-[1.35rem]">Leaderboard</h2>
          <div className="seg" role="tablist" aria-label="Rank by">
            <Link role="tab" aria-selected={by === "paid"} href={link({ by: "paid" })} replace scroll={false}>Paid</Link>
            <Link role="tab" aria-selected={by === "share"} href={link({ by: "share" })} replace scroll={false}>Their share</Link>
          </div>
        </div>
        <p className="mt-1 text-sm text-muted">{by === "paid" ? "Who put the most money down" : "Who had the most, splitting each spend among those there"} {periodWord}.</p>
        <ol className="card mt-3 divide-y divide-line px-4">
          {ranked.map((r, i) => (
            <li key={r.m.id} className="flex items-center gap-3 py-3">
              <span className={`num grid size-7 shrink-0 place-items-center rounded-full text-[0.8rem] font-bold ${i === 0 && r.value > 0 ? "bg-brand text-on-brand" : "bg-brand-soft text-brand"}`}>
                {i === 0 && r.value > 0 ? <Crown className="size-3.5" strokeWidth={2.5} aria-label="Top" /> : i + 1}
              </span>
              <Avatar name={r.m.name} color={r.m.color} picture={r.m.picture} size={40} dim={r.m.removed} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-medium">{r.m.id === me.id ? "You" : r.m.name}</span>
                  <span className="num shrink-0 font-bold">{formatINR(r.value)}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${Math.round((r.value / top) * 100)}%` }} />
                </div>
                <div className="mt-1 text-[0.75rem] text-muted">
                  {by === "paid" ? `${r.count} ${r.count === 1 ? "spend" : "spends"} · share ${formatINR(r.share)}` : `paid ${formatINR(r.paid)}`}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>
      ) : null}

      <section className="mt-7" aria-labelledby="log-h">
        <h2 id="log-h" className="display text-[1.35rem]">Spends</h2>
        {list.length === 0 ? (
          <div className="card mt-3 flex flex-col items-center px-6 py-10 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-brand-soft text-brand"><Plus className="size-7" strokeWidth={2.25} /></span>
            <p className="mt-4 max-w-[28ch] text-ink-2">{expenses.length ? `Nothing spent ${periodWord}.` : "Paid for chai, dinner or a cab? Log it here."}</p>
            <Link href={`/g/${id}/add`} className="btn btn-ink btn-sm mt-5">Add a spend</Link>
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {list.map((e) => (
              <li key={e._id.toHexString()}>
                <Link href={`/g/${id}/e/${e._id}`} className="card flex items-center gap-4 p-5 transition-transform active:scale-[0.99]">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[0.92rem] font-medium text-ink-2">
                      <span className="truncate">{e.description}</span>
                      {e.receiptUrl ? <Paperclip className="size-3.5 shrink-0 text-muted" aria-label="has receipt" /> : null}
                    </div>
                    <div className="display num mt-1 text-[1.65rem] leading-none">{formatINR(e.amount)}</div>
                    <div className="mt-2.5 flex items-center gap-1 text-[0.8rem] text-muted">
                      <span className="truncate">{who(e.paidBy)} paid · {dayLabel(e.date)}</span>
                      <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
                    </div>
                    <div className="mt-1 text-[0.8rem] text-muted">{e.splits.length} {e.splits.length === 1 ? "person" : "people"} there</div>
                  </div>
                  <CategoryArt category={e.category} size={80} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <nav className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-paper via-paper/95 to-paper/0 pb-[max(env(safe-area-inset-bottom),0.9rem)] pt-6">
        <div className="mx-auto max-w-xl px-5">
          <Link href={`/g/${id}/add`} className="btn btn-ink h-14 w-full text-[1.05rem]"><Plus className="size-5" strokeWidth={2.5} /> Add spend</Link>
        </div>
      </nav>
      {typeof sp.deleted === "string" ? <UndoToast groupId={id} expenseId={sp.deleted} /> : null}
    </Page>
  );
}
