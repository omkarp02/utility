import Link from "next/link";
import { Plus, UserPlus, Paperclip, MessageCircle, ArrowUpRight, Check } from "lucide-react";
import { requireUser } from "@/lib/session";
import { loadGroupFor, collections, isTracker, type Member } from "@/lib/groups";
import { TrackerHome } from "./tracker-home";
import { loadLedger } from "@/lib/ledger";
import { formatINR } from "@/lib/money";
import { Page, TopBar, Avatar, dayLabel } from "@/components/ui";
import { CategoryArt } from "@/components/category-icon";
import { Orbit } from "@/components/orbit";
import { InviteCard } from "./invite-card";
import { UndoToast } from "./undo-toast";
import { headers } from "next/headers";

export async function generateMetadata({ params }: PageProps<"/g/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/g/${id}`);
  const { group } = await loadGroupFor(user, id);
  return { title: group.name };
}

export default async function GroupHome({ params, searchParams }: PageProps<"/g/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/g/${id}`);
  const { group, me } = await loadGroupFor(user, id);
  const { expenses, settlements, balances, transfers, dues } = await loadLedger(group);
  // Per bill: what you still owe on it, and what others still owe you on bills you paid.
  const iOweOn = new Map<string, number>();
  const owedToMeOn = new Map<string, number>();
  for (const d of dues) if (d.expenseId) {
    if (d.from === me.id) iOweOn.set(d.expenseId, (iOweOn.get(d.expenseId) ?? 0) + d.amount);
    if (d.to === me.id) owedToMeOn.set(d.expenseId, (owedToMeOn.get(d.expenseId) ?? 0) + d.amount);
  }
  if (isTracker(group)) {
    const h0 = await headers();
    const url0 = `${h0.get("x-forwarded-proto") ?? "http"}://${h0.get("host")}/join/${group.inviteToken}`;
    return <TrackerHome group={group} me={me} expenses={expenses} sp={sp} inviteUrl={url0} showInvite={group.members.filter((m) => !m.removed && m.userId).length < 2 || !!sp.welcome} />;
  }
  const { activity, users } = await collections();
  const events = await activity.find({ groupId: group._id, kind: { $in: ["joined", "claimed", "added_member", "removed_member", "expense_deleted", "expense_edited", "expense_restored", "settlement_deleted"] } }).sort({ createdAt: -1 }).limit(60).toArray();

  const byId = new Map<string, Member>(group.members.map((m) => [m.id, m]));
  const who = (mid: string, cap = true) => (mid === me.id ? (cap ? "You" : "you") : (byId.get(mid)?.name ?? "Someone"));
  const mine = balances.get(me.id) ?? 0;
  const active = group.members.filter((m) => !m.removed);
  const joinedCount = active.filter((m) => m.userId).length;
  const h = await headers();
  const inviteUrl = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}/join/${group.inviteToken}`;

  // Upi ids of joined members, for "remind" messages.
  const memberUsers = await users.find({ _id: { $in: active.flatMap((m) => (m.userId ? [m.userId] : [])) } }, { projection: { upiId: 1 } }).toArray();
  const myUpi = memberUsers.find((u) => u._id.equals(user._id))?.upiId;

  const myTransfers = transfers.filter((t) => t.from === me.id || t.to === me.id);

  type Item =
    | { kind: "expense"; date: string; at: number; e: (typeof expenses)[number] }
    | { kind: "settlement"; date: string; at: number; s: (typeof settlements)[number] }
    | { kind: "event"; date: string; at: number; text: string; href?: string };
  const ist = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  const items: Item[] = [
    ...expenses.map((e) => ({ kind: "expense" as const, date: e.date, at: e.createdAt.getTime(), e })),
    ...settlements.map((s) => ({ kind: "settlement" as const, date: s.date, at: s.createdAt.getTime(), s })),
    ...events
      .filter((ev) => !(ev.kind === "expense_deleted" && expenses.some((e) => e._id.toHexString() === ev.subject)))
      // An immediate undo isn't news: hide a restore that came within a minute of the delete.
      .filter((ev) => !(ev.kind === "expense_restored" && events.some((d) => d.kind === "expense_deleted" && d.subject === ev.subject && ev.createdAt.getTime() - d.createdAt.getTime() < 60_000)))
      .map((ev) => {
      const subj = ev.subject ? byId.get(ev.subject)?.name : undefined;
      const text =
        ev.kind === "joined" ? `${who(ev.actor)} joined` :
        ev.kind === "claimed" ? (ev.text && ev.text !== byId.get(ev.actor)?.name ? `${who(ev.actor)} joined as “${ev.text}”` : `${who(ev.actor)} joined`) :
        ev.kind === "expense_edited" ? `${who(ev.actor)} edited “${ev.text ?? "an expense"}”` :
        ev.kind === "expense_restored" ? `${who(ev.actor)} restored “${ev.text ?? "an expense"}”` :
        ev.kind === "settlement_deleted" ? `${who(ev.actor)} deleted a payment` :
        ev.kind === "added_member" ? `${who(ev.actor)} added ${subj ?? "someone"}` :
        ev.kind === "removed_member" ? (ev.actor === ev.subject ? `${who(ev.actor)} left` : `${who(ev.actor)} removed ${subj ?? "someone"}`) :
        `${who(ev.actor)} deleted “${ev.text ?? "an expense"}”`;
      const href = ev.kind.startsWith("expense_") && ev.subject ? `/g/${id}/e/${ev.subject}` : ev.kind === "settlement_deleted" && ev.subject ? `/g/${id}/s/${ev.subject}` : undefined;
      return { kind: "event" as const, date: ist(ev.createdAt), at: ev.createdAt.getTime(), text, href };
    }),
  ].sort((a, b) => (a.date === b.date ? b.at - a.at : a.date < b.date ? 1 : -1));
  const days: { date: string; items: Item[] }[] = [];
  for (const it of items) {
    const last = days.at(-1);
    if (last?.date === it.date) last.items.push(it);
    else days.push({ date: it.date, items: [it] });
  }

  const faces = active.slice(0, 6);
  const settleHref = (t: { from: string; to: string; amount: number }) => `/g/${id}/settle?from=${t.from}&to=${t.to}`;

  // Only your own dues, each straight to the person who paid. Nothing is combined across people.
  const ordered = [...myTransfers.filter((t) => t.from === me.id), ...myTransfers.filter((t) => t.to === me.id)];
  const transferRow = (t: (typeof transfers)[number]) => {
              const iPay = t.from === me.id;
              const iGet = t.to === me.id;
              const from = byId.get(t.from)!;
              const to = byId.get(t.to)!;
              const other = iPay ? to : iGet ? from : null;
              const remind = `Hey ${from.name.split(" ")[0]}, for "${group.name}" on Tab you owe me ${formatINR(t.amount)}.${myUpi ? ` My UPI: ${myUpi}` : ""}`;
              return (
                <li key={t.from + t.to} className="card flex items-center gap-3 px-3 py-2.5 pr-3">
                  {other ? (
                    <Avatar name={other.name} color={other.color} picture={other.picture} size={40} />
                  ) : (
                    <span className="flex shrink-0 -space-x-1.5">
                      <span className="relative z-10 rounded-full ring-[3px] ring-card"><Avatar name={from.name} color={from.color} picture={from.picture} size={34} /></span>
                      <span className="rounded-full ring-[3px] ring-card"><Avatar name={to.name} color={to.color} picture={to.picture} size={34} /></span>
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-[0.9rem] leading-snug text-ink-2 text-balance">
                      {iPay ? (
                        <>You <span className="whitespace-nowrap">pay <span className="font-semibold text-ink">{to.name}</span></span></>
                      ) : iGet ? (
                        <><span className="font-semibold text-ink">{from.name}</span> <span className="whitespace-nowrap">pays you</span></>
                      ) : (
                        <>{from.name} <span className="whitespace-nowrap">pays {to.name}</span></>
                      )}
                    </div>
                    <div className={`num text-[1.15rem] font-bold ${iPay ? "text-owe" : iGet ? "text-owed" : "text-ink"}`}>{formatINR(t.amount)}</div>
                  </div>
                  {iPay ? (
                    <Link href={settleHref(t)} className="btn btn-ink btn-sm shrink-0">Pay</Link>
                  ) : iGet ? (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <a className="inline-flex h-9 items-center gap-1 rounded-full bg-brand-soft px-3 text-[0.85rem] font-semibold text-brand" aria-label={`Remind ${from.name} on WhatsApp`} href={`https://wa.me/?text=${encodeURIComponent(remind)}`} target="_blank" rel="noreferrer">
                        <MessageCircle className="size-4" aria-hidden /> Remind
                      </a>
                      <Link href={settleHref(t)} className="btn btn-ghost btn-sm h-9 px-3 text-[0.85rem]">Got it</Link>
                    </div>
                  ) : (
                    <Link href={settleHref(t)} className="shrink-0 text-sm font-semibold text-brand">Record</Link>
                  )}
                </li>
              );
  };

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
      <section className="card mt-3 p-5" aria-label="Your balance">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            {mine === 0 ? (
              <>
                <p className="text-[0.9rem] font-medium text-ink-2">{!expenses.length ? "No bills yet" : transfers.length ? "You owe nothing, nobody owes you" : "Nobody owes anybody"}</p>
                <p className="display mt-1 text-[2.1rem] leading-none">{!expenses.length ? "Fresh start" : transfers.length ? "You’re square" : "All square"}</p>
              </>
            ) : (
              <>
                <p className={`inline-flex rounded-full px-2.5 py-0.5 text-[0.8rem] font-semibold ${mine > 0 ? "bg-owed-bg text-owed" : "bg-owe-bg text-owe"}`}>{mine > 0 ? "You get back" : "You owe"}</p>
                <p className="display num mt-2 text-[2.5rem] leading-none">{formatINR(Math.abs(mine))}</p>
              </>
            )}
            <p className="mt-2 text-[0.82rem] text-muted">{expenses.length} {expenses.length === 1 ? "bill" : "bills"} · {active.length} people</p>
          </div>
          <Link href={`/g/${id}/people`} aria-hidden tabIndex={-1} className="w-[124px] shrink-0">
            <Orbit faces={faces} size={124} base={30} />
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Link href={`/g/${id}/settle`} className="btn btn-ink btn-sm">Settle up</Link>
          <Link href={`/g/${id}/people`} className="btn btn-ghost btn-sm">Invite & people</Link>
        </div>
      </section>

      {me.archived ? (
        <p className="card mt-5 flex items-center justify-between gap-3 px-5 py-4 text-sm text-ink-2">
          You archived this group.
          <Link href={`/g/${id}/people`} className="font-semibold text-brand link">Unarchive</Link>
        </p>
      ) : null}

      {joinedCount < 2 || sp.welcome ? <InviteCard url={inviteUrl} groupName={group.name} /> : null}

      {ordered.length > 0 ? (
        <section className="mt-6" aria-labelledby="settle-h">
          <h2 id="settle-h" className="display text-[1.35rem]">Your payments</h2>
          <ul className="mt-3 space-y-2.5">{ordered.slice(0, 2).map(transferRow)}</ul>
          {ordered.length > 2 ? (
            <details className="group mt-2.5 flex flex-col">
              <summary className="order-last flex cursor-pointer list-none items-center justify-center gap-1 rounded-full py-1.5 text-sm font-semibold text-brand">
                <span className="group-open:hidden">See all {ordered.length}</span>
                <span className="hidden group-open:inline">Show less</span>
              </summary>
              <ul className="mb-1 space-y-2.5">{ordered.slice(2).map(transferRow)}</ul>
            </details>
          ) : null}
          <p className="mt-3 text-sm text-muted">You pay each person back for the bills they paid. Open a bill to pay just that one.</p>
        </section>
      ) : null}

      <section className="mt-6" aria-labelledby="feed-h">
        <h2 id="feed-h" className="display text-[1.35rem]">Recent bills</h2>
        {days.length === 0 ? (
          <div className="card mt-3 flex flex-col items-center px-6 py-10 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-brand-soft text-brand"><Plus className="size-7" strokeWidth={2.25} /></span>
            <p className="mt-4 max-w-[26ch] text-ink-2">Paid for something? Add it and pick who shared it.</p>
            <Link href={`/g/${id}/add`} className="btn btn-ink btn-sm mt-5">Add the first bill</Link>
          </div>
        ) : (
          days.map((d) => (
            <div key={d.date} className="mt-3">
              <h3 className="sr-only">{dayLabel(d.date)}</h3>
              <ul className="space-y-3">
                {d.items.map((it) => {
                  if (it.kind === "event") {
                    return (
                      <li key={"v" + it.at + it.text} className="px-2 text-sm text-muted">
                        {it.href ? <Link href={it.href} className="link">{it.text}</Link> : it.text}
                      </li>
                    );
                  }
                  if (it.kind === "settlement") {
                    const s = it.s;
                    return (
                      <li key={s._id.toHexString()}>
                        <Link href={`/g/${id}/s/${s._id}`} className="flex items-center gap-3 rounded-[24px] bg-owed-bg/60 p-4 transition-transform active:scale-[0.99]">
                          <CategoryArt category="payment" size={52} />
                          <div className="min-w-0 flex-1 text-[0.95rem] font-medium">{who(s.from)} paid {who(s.to, false)}<span className="block text-[0.78rem] font-normal text-muted">{dayLabel(s.date)}</span></div>
                          <span className="num font-bold text-owed">{formatINR(s.amount)}</span>
                        </Link>
                      </li>
                    );
                  }
                  const e = it.e;
                  const myShare = e.splits.find((s) => s.memberId === me.id)?.amount ?? 0;
                  const effect = (e.paidBy === me.id ? e.amount : 0) - myShare;
                  const eid = e._id.toHexString();
                  const left = e.paidBy === me.id ? (owedToMeOn.get(eid) ?? 0) : (iOweOn.get(eid) ?? 0);
                  return (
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
                          {effect !== 0 && left > 0 ? (
                            <div className={`num mt-1.5 text-[0.82rem] font-semibold ${effect > 0 ? "text-owed" : "text-owe"}`}>{effect > 0 ? `you get back ${formatINR(left)}` : `you owe ${formatINR(left)}`}</div>
                          ) : effect !== 0 ? (
                            <div className="mt-1.5 flex items-center gap-1 text-[0.82rem] font-semibold text-owed"><Check className="size-3.5" aria-hidden /> {effect > 0 ? "everyone paid you back" : "paid back"}</div>
                          ) : (
                            <div className="mt-1.5 text-[0.82rem] text-muted">{myShare ? "you paid your share" : "you're not in this one"}</div>
                          )}
                        </div>
                        <CategoryArt category={e.category} size={80} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </section>

      <nav className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-paper via-paper/95 to-paper/0 pb-[max(env(safe-area-inset-bottom),0.9rem)] pt-6">
        <div className="mx-auto max-w-xl px-5">
          <Link href={`/g/${id}/add`} className="btn btn-ink h-14 w-full text-[1.05rem]"><Plus className="size-5" strokeWidth={2.5} /> Add expense</Link>
        </div>
      </nav>
      {typeof sp.deleted === "string" ? <UndoToast groupId={id} expenseId={sp.deleted} /> : null}
    </Page>
  );
}
