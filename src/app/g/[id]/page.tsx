import Link from "next/link";
import { Plus, Users, ArrowRightLeft, Paperclip } from "lucide-react";
import { requireUser } from "@/lib/session";
import { loadGroupFor, collections, type Member } from "@/lib/groups";
import { loadLedger } from "@/lib/ledger";
import { formatINR, paiseToInput } from "@/lib/money";
import { Page, TopBar, Avatar, dayLabel } from "@/components/ui";
import { CategoryIcon } from "@/components/category-icon";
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
  const { expenses, settlements, balances, transfers } = await loadLedger(group);
  const { activity, users } = await collections();
  const events = await activity.find({ groupId: group._id, kind: { $in: ["joined", "claimed", "added_member", "removed_member", "expense_deleted"] } }).sort({ createdAt: -1 }).limit(30).toArray();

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
  const otherTransfers = transfers.filter((t) => t.from !== me.id && t.to !== me.id);
  const involvesStranger = myTransfers.some((t) => {
    const other = t.from === me.id ? t.to : t.from;
    return !expenses.some((e) => [e.paidBy, ...e.splits.map((s) => s.memberId)].includes(me.id) && [e.paidBy, ...e.splits.map((s) => s.memberId)].includes(other));
  });

  type Item =
    | { kind: "expense"; date: string; at: number; e: (typeof expenses)[number] }
    | { kind: "settlement"; date: string; at: number; s: (typeof settlements)[number] }
    | { kind: "event"; date: string; at: number; text: string };
  const ist = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  const items: Item[] = [
    ...expenses.map((e) => ({ kind: "expense" as const, date: e.date, at: e.createdAt.getTime(), e })),
    ...settlements.map((s) => ({ kind: "settlement" as const, date: s.date, at: s.createdAt.getTime(), s })),
    ...events.filter((ev) => !(ev.kind === "expense_deleted" && expenses.some((e) => e._id.toHexString() === ev.subject))).map((ev) => {
      const subj = ev.subject ? byId.get(ev.subject)?.name : undefined;
      const text =
        ev.kind === "joined" ? `${who(ev.actor)} joined` :
        ev.kind === "claimed" ? `${who(ev.actor)} joined` :
        ev.kind === "added_member" ? `${who(ev.actor)} added ${subj ?? "someone"}` :
        ev.kind === "removed_member" ? (ev.actor === ev.subject ? `${who(ev.actor)} left` : `${who(ev.actor)} removed ${subj ?? "someone"}`) :
        `${who(ev.actor)} deleted “${ev.text ?? "an expense"}”`;
      return { kind: "event" as const, date: ist(ev.createdAt), at: ev.createdAt.getTime(), text };
    }),
  ].sort((a, b) => (a.date === b.date ? b.at - a.at : a.date < b.date ? 1 : -1));
  const days: { date: string; items: Item[] }[] = [];
  for (const it of items) {
    const last = days.at(-1);
    if (last?.date === it.date) last.items.push(it);
    else days.push({ date: it.date, items: [it] });
  }

  return (
    <Page>
      <TopBar
        back="/groups"
        title="Groups"
        right={
          <Link href={`/g/${id}/people`} className="flex items-center gap-2 rounded-full px-3 py-2 text-sm hover:bg-card">
            <Users className="size-4" /> {active.length}
          </Link>
        }
      />
      <h1 className="display mt-2 text-[2.75rem] leading-[1.05]">{group.name}</h1>

      <p className="mt-5 text-[1.35rem] leading-snug">
        {mine === 0 ? (
          <span className="text-ink-2">{expenses.length ? "You're all square here." : "Nothing spent yet."}</span>
        ) : mine > 0 ? (
          <>You get back <strong className="num font-semibold text-owed">{formatINR(mine)}</strong> overall.</>
        ) : (
          <>You owe <strong className="num font-semibold text-owe">{formatINR(-mine)}</strong> overall.</>
        )}
      </p>

      {joinedCount < 2 || sp.welcome ? <InviteCard url={inviteUrl} groupName={group.name} /> : null}

      {transfers.length > 0 ? (
        <section className="mt-8" aria-labelledby="settle-h">
          <h2 id="settle-h" className="text-sm font-semibold text-muted">To settle up</h2>
          <ul className="mt-2 rule">
            {[...myTransfers, ...otherTransfers].map((t) => {
              const iPay = t.from === me.id;
              const iGet = t.to === me.id;
              const remind = `Hey ${byId.get(t.from)?.name.split(" ")[0]}, for "${group.name}" on Tab you owe me ${formatINR(t.amount)}.${myUpi ? ` My UPI: ${myUpi}` : ""}`;
              return (
                <li key={t.from + t.to} className="flex items-center gap-3 border-b border-line py-3">
                  <Avatar name={byId.get(t.from)!.name} color={byId.get(t.from)!.color} size={28} />
                  <div className="min-w-0 flex-1 text-[0.95rem]">
                    <span className={iPay ? "font-medium" : ""}>{who(t.from)}</span>
                    <span className="text-muted"> {iPay ? "pay" : "pays"} </span>
                    <span className={iGet ? "font-medium" : ""}>{who(t.to, false)}</span>
                    <div className="num text-[1.05rem] font-semibold">{formatINR(t.amount)}</div>
                  </div>
                  {iPay ? (
                    <Link href={`/g/${id}/settle?from=${t.from}&to=${t.to}&amount=${paiseToInput(t.amount)}`} className="btn btn-ink btn-sm">Pay</Link>
                  ) : iGet ? (
                    <div className="flex gap-2">
                      <a className="btn btn-ghost btn-sm" href={`https://wa.me/?text=${encodeURIComponent(remind)}`} target="_blank" rel="noreferrer">Remind</a>
                      <Link href={`/g/${id}/settle?from=${t.from}&to=${t.to}&amount=${paiseToInput(t.amount)}`} className="btn btn-ghost btn-sm">Got it</Link>
                    </div>
                  ) : (
                    <Link href={`/g/${id}/settle?from=${t.from}&to=${t.to}&amount=${paiseToInput(t.amount)}`} className="text-sm text-muted link">Record</Link>
                  )}
                </li>
              );
            })}
          </ul>
          {involvesStranger ? (
            <p className="mt-2 text-sm text-muted">Payments are combined across the group so everyone settles in fewer transfers. That&apos;s why you may pay someone you didn&apos;t share a bill with.</p>
          ) : null}
        </section>
      ) : null}

      <section className="mt-10" aria-labelledby="feed-h">
        <h2 id="feed-h" className="sr-only">Activity</h2>
        {days.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-2 px-5 py-8 text-center">
            <p className="text-ink-2">Paid for something? Add it and pick who shared it.</p>
            <Link href={`/g/${id}/add`} className="btn btn-ink btn-sm mt-4"><Plus className="size-4" /> Add the first expense</Link>
          </div>
        ) : (
          days.map((d) => (
            <div key={d.date} className="mb-6">
              <h3 className="sticky top-0 z-10 bg-paper py-2 text-sm font-semibold text-muted">{dayLabel(d.date)}</h3>
              <ul>
                {d.items.map((it) => {
                  if (it.kind === "event") {
                    return <li key={"v" + it.at + it.text} className="py-2 pl-12 text-sm text-muted">{it.text}</li>;
                  }
                  if (it.kind === "settlement") {
                    const s = it.s;
                    return (
                      <li key={s._id.toHexString()}>
                        <Link href={`/g/${id}/s/${s._id}`} className="flex items-center gap-3 rounded-xl py-3 hover:bg-card">
                          <span className="grid size-9 place-items-center rounded-full bg-owed-bg text-owed"><ArrowRightLeft className="size-4" strokeWidth={2} /></span>
                          <div className="min-w-0 flex-1 text-[0.95rem]">{who(s.from)} paid {who(s.to, false)}</div>
                          <span className="num font-medium">{formatINR(s.amount)}</span>
                        </Link>
                      </li>
                    );
                  }
                  const e = it.e;
                  const myShare = e.splits.find((s) => s.memberId === me.id)?.amount ?? 0;
                  const effect = (e.paidBy === me.id ? e.amount : 0) - myShare;
                  return (
                    <li key={e._id.toHexString()}>
                      <Link href={`/g/${id}/e/${e._id}`} className="flex items-center gap-3 rounded-xl py-3 hover:bg-card">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-card text-ink-2 ring-1 ring-line"><CategoryIcon category={e.category} /></span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 truncate text-[0.98rem] font-medium">
                            <span className="truncate">{e.description}</span>
                            {e.receiptUrl ? <Paperclip className="size-3.5 shrink-0 text-muted" aria-label="has receipt" /> : null}
                          </div>
                          <div className="num truncate text-sm text-muted">{who(e.paidBy)} paid {formatINR(e.amount)}</div>
                        </div>
                        <div className="text-right text-sm">
                          {effect > 0 ? <><div className="text-muted">you lent</div><div className="num font-medium text-owed">{formatINR(effect)}</div></>
                          : effect < 0 ? <><div className="text-muted">you owe</div><div className="num font-medium text-owe">{formatINR(-effect)}</div></>
                          : <div className="text-faint">{myShare ? "your share" : "not involved"}</div>}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </section>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-3">
        <div className="mx-auto flex max-w-xl gap-3 px-5">
          <Link href={`/g/${id}/settle`} className="btn btn-ghost">Settle up</Link>
          <Link href={`/g/${id}/add`} className="btn btn-ink flex-1"><Plus className="size-5" /> Add expense</Link>
        </div>
      </nav>
      {typeof sp.deleted === "string" ? <UndoToast groupId={id} expenseId={sp.deleted} /> : null}
    </Page>
  );
}
