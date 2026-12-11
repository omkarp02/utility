import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Pencil, Split as SplitIcon } from "lucide-react";
import { requireUser } from "@/lib/session";
import { loadGroupFor, collections, parseId, isTracker, canEditExpense, CATEGORIES } from "@/lib/groups";
import { formatINR } from "@/lib/money";
import { loadLedger } from "@/lib/ledger";
import { Page, TopBar, Avatar, dayLabel } from "@/components/ui";
import { CategoryArt } from "@/components/category-icon";
import { PayFace } from "@/components/orbit";
import { DeleteExpense, RestoreExpense } from "./delete-expense";

export default async function ExpenseDetail({ params }: PageProps<"/g/[id]/e/[eid]">) {
  const { id, eid } = await params;
  const user = await requireUser(`/g/${id}`);
  const { group, me } = await loadGroupFor(user, id);
  const _id = parseId(eid);
  const { expenses } = await collections();
  const e = _id ? await expenses.findOne({ _id, groupId: group._id }) : null;
  if (!e) notFound();
  const byId = new Map(group.members.map((m) => [m.id, m]));
  const tracker = isTracker(group);
  // A spend tracker has no paybacks, so no "settled / still to pay" states.
  const ledger = e.deletedAt || tracker ? null : await loadLedger(group);
  // What each person still owes the payer on this bill. Each bill is paid back on its own, to whoever paid it.
  const owing = new Map<string, number>();
  for (const d of ledger?.dues ?? []) if (d.expenseId === eid && d.to === e.paidBy) owing.set(d.from, (owing.get(d.from) ?? 0) + d.amount);
  const myLeft = owing.get(me.id) ?? 0;
  const payer = byId.get(e.paidBy);
  const others = e.splits.filter((s) => s.memberId !== e.paidBy);
  const settledCount = others.filter((s) => !owing.get(s.memberId)).length;
  const name = (mid?: string) => (mid === me.id ? "You" : (mid && byId.get(mid)?.name) || "Someone");
  const cat = CATEGORIES.find((c) => c.key === e.category)?.label ?? "Other";
  const modeLabel = e.splitMode === "equal" ? "Split equally" : e.splitMode === "shares" ? "Split by shares" : "Split by amounts";

  return (
    <Page>
      <TopBar
        back={`/g/${id}`}
        title={tracker ? "Spend" : "Bill details"}
        right={e.deletedAt || !canEditExpense(group, e, me.id) ? null : <Link href={`/g/${id}/e/${eid}/edit`} aria-label="Edit bill" className="grid size-10 place-items-center rounded-full bg-card text-ink shadow-[var(--shadow-card)] hover:text-brand"><Pencil className="size-4" /></Link>}
      />
      {e.deletedAt ? <p className="mt-2 rounded-2xl bg-owe-bg px-4 py-3 text-sm font-medium text-owe">{name(e.deletedBy)} deleted this expense. It no longer counts toward balances.</p> : null}
      <section className="card mt-3 p-5">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-[0.95rem] font-medium text-ink-2">{e.description}</h2>
            <p className="display num mt-1 text-[2.4rem] leading-none">{formatINR(e.amount)}</p>
            <p className="mt-3 inline-flex items-center gap-1.5 text-[0.85rem] font-medium text-ink-2">
              <SplitIcon className="size-4 text-brand" aria-hidden /> {tracker ? `${e.splits.length} ${e.splits.length === 1 ? "person" : "people"} there · ${formatINR(Math.round(e.amount / Math.max(1, e.splits.length)))} each` : modeLabel}
            </p>
            <p className="mt-1 text-[0.82rem] text-muted">{cat} · {dayLabel(e.date)}</p>
          </div>
          <CategoryArt category={e.category} size={92} />
        </div>
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand-soft py-1 pl-1 pr-3 text-sm text-ink-2">
          <Avatar name={byId.get(e.paidBy)?.name ?? "?"} color={byId.get(e.paidBy)?.color ?? "#888"} picture={byId.get(e.paidBy)?.picture} size={26} />
          Paid by <strong className="font-semibold text-ink">{name(e.paidBy)}</strong>
        </p>
      </section>

      {ledger && myLeft > 0 && !payer?.removed ? (
        <section className="card mt-4 flex items-center gap-3 p-4">
          <Avatar name={payer?.name ?? "?"} color={payer?.color ?? "#888"} picture={payer?.picture} size={44} />
          <div className="min-w-0 flex-1">
            <p className="text-[0.9rem] text-ink-2">You owe <strong className="font-semibold text-ink">{payer?.name}</strong></p>
            <p className="display num text-[1.5rem] leading-tight text-owe">{formatINR(myLeft)}</p>
          </div>
          <Link href={`/g/${id}/settle?e=${eid}`} className="btn btn-ink btn-sm shrink-0">Pay</Link>
        </section>
      ) : null}

      <section className="mt-7">
        <h2 className="flex items-baseline justify-between">
          <span className="display text-[1.25rem]">{tracker ? "Who was there" : ledger && others.length && settledCount < others.length ? "Pending payments" : "Who's in"}</span>
          {ledger && others.length ? <span className="num rounded-full bg-owed-bg px-2.5 py-0.5 text-[0.8rem] font-semibold text-owed">{settledCount} of {others.length} settled</span> : null}
        </h2>
        <ul className="card mt-3 grid grid-cols-3 gap-x-2 gap-y-5 px-3 py-5">
          {e.splits.map((s) => {
            const m = byId.get(s.memberId);
            const left = owing.get(s.memberId) ?? 0;
            const isPayer = s.memberId === e.paidBy;
            const paid = !ledger ? 0 : isPayer ? 1 : s.amount ? (s.amount - left) / s.amount : 1;
            return (
              <li key={s.memberId} className="flex flex-col items-center text-center">
                <PayFace name={m?.name ?? "?"} color={m?.color ?? "#888"} picture={m?.picture} paid={paid} size={52} dim={m?.removed} />
                <span className="mt-1.5 w-full truncate text-[0.85rem] font-medium">{name(s.memberId).split(" ")[0]}{m?.removed ? <span className="text-muted"> (left)</span> : null}</span>
                <span className="num text-[0.95rem] font-bold">{formatINR(s.amount)}</span>
                {s.weight ? <span className="text-[0.72rem] text-muted">{s.weight} {s.weight === 1 ? "share" : "shares"}</span> : null}
                {!ledger ? (tracker && isPayer ? <span className="text-[0.75rem] font-medium text-brand">paid</span> : null) : isPayer ? (
                  <span className="text-[0.75rem] text-muted">paid the bill</span>
                ) : left ? (
                  <>
                    <span className="num text-[0.75rem] font-medium text-owe">{left === s.amount ? "not paid back" : `${formatINR(left)} left`}</span>
                    {e.paidBy === me.id && !m?.removed ? <Link href={`/g/${id}/settle?e=${eid}&from=${s.memberId}`} className="mt-1 text-[0.75rem] font-semibold text-brand underline-offset-2 hover:underline">Mark paid</Link> : null}
                  </>
                ) : (
                  <span className="flex items-center gap-0.5 text-[0.75rem] font-medium text-owed"><Check className="size-3" /> settled</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {e.note ? <p className="mt-6 whitespace-pre-wrap text-ink-2">{e.note}</p> : null}

      {e.receiptUrl ? (
        <a href={e.receiptUrl} target="_blank" rel="noreferrer" className="card mt-8 block overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={e.receiptUrl} alt={`Receipt for ${e.description}`} className="max-h-[70vh] w-full object-contain bg-card" />
        </a>
      ) : null}

      <p className="mt-8 text-sm text-muted">
        Added by {name(e.createdBy).replace(/^You$/, "you")} {e.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}
        {e.updatedAt ? <> · edited by {name(e.updatedBy).replace(/^You$/, "you")} {e.updatedAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}</> : null}
      </p>
      {e.deletedAt ? <RestoreExpense groupId={id} expenseId={eid} /> : <DeleteExpense groupId={id} expenseId={eid} settledCount={settledCount} />}
    </Page>
  );
}
