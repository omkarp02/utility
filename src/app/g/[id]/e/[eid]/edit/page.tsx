import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { loadGroupFor, clientMembers, collections, parseId, isTracker, canEditExpense } from "@/lib/groups";
import { Page, TopBar } from "@/components/ui";
import { ExpenseForm } from "../../../expense-form";

export const metadata = { title: "Edit expense" };

export default async function Edit({ params }: PageProps<"/g/[id]/e/[eid]/edit">) {
  const { id, eid } = await params;
  const user = await requireUser(`/g/${id}`);
  const { group, me } = await loadGroupFor(user, id);
  const _id = parseId(eid);
  const { expenses } = await collections();
  const e = _id ? await expenses.findOne({ _id, groupId: group._id, deletedAt: { $exists: false } }) : null;
  if (!e) notFound();
  if (!canEditExpense(group, e, me.id)) redirect(`/g/${id}/e/${eid}`);
  return (
    <Page>
      <TopBar back={`/g/${id}/e/${eid}`} title="Edit expense" />
      <ExpenseForm
        key={e.version}
        groupId={id}
        members={clientMembers(group, me.id)}
        meId={me.id}
        tracker={isTracker(group)}
        initial={{
          expenseId: eid,
          version: e.version,
          description: e.description,
          category: e.category,
          amount: e.amount,
          date: e.date,
          paidBy: e.paidBy,
          mode: e.splitMode,
          splits: e.splits.map((s) => ({ memberId: s.memberId, amount: s.amount, weight: s.weight })),
          receiptUrl: e.receiptUrl,
          note: e.note,
        }}
      />
    </Page>
  );
}
