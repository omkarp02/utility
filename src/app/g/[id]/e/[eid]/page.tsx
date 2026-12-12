import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Split as SplitIcon, ChevronRight } from "lucide-react";
import { requireUser } from "@/lib/session";
import { loadGroupFor, collections, parseId, isTracker, canEditExpense, CATEGORIES } from "@/lib/groups";
import { formatINR } from "@/lib/money";
import { Page, TopBar, Avatar, dayLabel } from "@/components/ui";
import { CategoryArt } from "@/components/category-icon";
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

      <section className="mt-7">
        <h2 className="flex items-baseline justify-between">
          <span className="display text-[1.25rem]">{tracker ? "Who was there" : "Who's in"}</span>
        </h2>
        <ul className="card mt-3 grid grid-cols-3 gap-x-2 gap-y-5 px-3 py-5">
          {e.splits.map((s) => {
            const m = byId.get(s.memberId);
            const isPayer = s.memberId === e.paidBy;
            return (
              <li key={s.memberId} className="flex flex-col items-center text-center">
                <span className={`rounded-full p-[3px] ${isPayer ? "ring-[2.5px] ring-brand" : ""}`}>
                  <Avatar name={m?.name ?? "?"} color={m?.color ?? "#888"} picture={m?.picture} size={48} dim={m?.removed} />
                </span>
                <span className="mt-1.5 w-full truncate text-[0.85rem] font-medium">{name(s.memberId).split(" ")[0]}{m?.removed ? <span className="text-muted"> (left)</span> : null}</span>
                <span className="num text-[0.95rem] font-bold">{formatINR(s.amount)}</span>
                {s.weight ? <span className="text-[0.72rem] text-muted">{s.weight} {s.weight === 1 ? "share" : "shares"}</span> : null}
                {isPayer ? <span className="text-[0.75rem] font-medium text-brand">paid</span> : null}
              </li>
            );
          })}
        </ul>
        {!tracker && !e.deletedAt && e.splits.some((x) => x.memberId === me.id) && e.paidBy !== me.id ? (
          <Link href={`/g/${id}/settle`} className="mt-3 flex items-center justify-between gap-3 rounded-[18px] bg-brand-soft px-4 py-3 text-sm text-ink-2">
            <span>Your <strong className="num font-semibold text-ink">{formatINR(e.splits.find((x) => x.memberId === me.id)?.amount ?? 0)}</strong> share counts toward your group settlement</span>
            <ChevronRight className="size-4 shrink-0 text-brand" aria-hidden />
          </Link>
        ) : null}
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
      {e.deletedAt ? <RestoreExpense groupId={id} expenseId={eid} /> : <DeleteExpense groupId={id} expenseId={eid} />}
    </Page>
  );
}
