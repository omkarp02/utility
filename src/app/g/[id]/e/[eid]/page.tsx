import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { requireUser } from "@/lib/session";
import { loadGroupFor, collections, parseId, CATEGORIES } from "@/lib/groups";
import { formatINR } from "@/lib/money";
import { Page, TopBar, Avatar, dayLabel } from "@/components/ui";
import { CategoryIcon } from "@/components/category-icon";
import { DeleteExpense } from "./delete-expense";

export default async function ExpenseDetail({ params }: PageProps<"/g/[id]/e/[eid]">) {
  const { id, eid } = await params;
  const user = await requireUser(`/g/${id}`);
  const { group, me } = await loadGroupFor(user, id);
  const _id = parseId(eid);
  const { expenses } = await collections();
  const e = _id ? await expenses.findOne({ _id, groupId: group._id }) : null;
  if (!e) notFound();
  const byId = new Map(group.members.map((m) => [m.id, m]));
  const name = (mid?: string) => (mid === me.id ? "You" : (mid && byId.get(mid)?.name) || "Someone");
  const cat = CATEGORIES.find((c) => c.key === e.category)?.label ?? "Other";
  const modeLabel = e.splitMode === "equal" ? "Split equally" : e.splitMode === "shares" ? "Split by shares" : "Split by amounts";

  return (
    <Page>
      <TopBar
        back={`/g/${id}`}
        title={group.name}
        right={e.deletedAt ? null : <Link href={`/g/${id}/e/${eid}/edit`} className="btn btn-ghost btn-sm"><Pencil className="size-4" /> Edit</Link>}
      />
      {e.deletedAt ? <p className="mt-2 rounded-xl bg-owe-bg px-4 py-3 text-sm text-owe">{name(e.deletedBy)} deleted this expense. It no longer counts toward balances.</p> : null}
      <div className="mt-4 flex items-center gap-2 text-sm text-muted">
        <CategoryIcon category={e.category} className="size-4" /> {cat} · {dayLabel(e.date)}
      </div>
      <h1 className="display mt-2 text-[2.5rem] leading-tight">{e.description}</h1>
      <p className="num mt-3 text-[2rem] font-semibold tracking-tight">{formatINR(e.amount)}</p>
      <p className="mt-1 text-ink-2">{name(e.paidBy)} paid</p>

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-muted">{modeLabel}</h2>
        <ul className="mt-2 rule">
          {e.splits.map((s) => {
            const m = byId.get(s.memberId);
            return (
              <li key={s.memberId} className="flex items-center gap-3 border-b border-line py-3">
                <Avatar name={m?.name ?? "?"} color={m?.color ?? "#888"} size={28} dim={m?.removed} />
                <span className="flex-1">{name(s.memberId)}{m?.removed ? <span className="text-muted"> (left)</span> : null}{s.weight ? <span className="text-muted"> · {s.weight} {s.weight === 1 ? "share" : "shares"}</span> : null}</span>
                <span className="num font-medium">{formatINR(s.amount)}</span>
              </li>
            );
          })}
        </ul>
      </section>

      {e.note ? <p className="mt-6 whitespace-pre-wrap text-ink-2">{e.note}</p> : null}

      {e.receiptUrl ? (
        <a href={e.receiptUrl} target="_blank" rel="noreferrer" className="mt-8 block overflow-hidden rounded-2xl ring-1 ring-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={e.receiptUrl} alt={`Receipt for ${e.description}`} className="max-h-[70vh] w-full object-contain bg-card" />
        </a>
      ) : null}

      <p className="mt-8 text-sm text-muted">
        Added by {name(e.createdBy).replace(/^You$/, "you")} {e.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}
        {e.updatedAt ? <> · edited by {name(e.updatedBy).replace(/^You$/, "you")} {e.updatedAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}</> : null}
      </p>
      {e.deletedAt ? null : <DeleteExpense groupId={id} expenseId={eid} />}
    </Page>
  );
}
