import { requireUser } from "@/lib/session";
import { loadGroupFor, clientMembers, isTracker } from "@/lib/groups";
import { Page, TopBar } from "@/components/ui";
import { ExpenseForm } from "../expense-form";

export async function generateMetadata({ params }: PageProps<"/g/[id]/add">) {
  const { id } = await params;
  const user = await requireUser(`/g/${id}/add`);
  const { group } = await loadGroupFor(user, id);
  return { title: isTracker(group) ? "Add spend" : "Add expense" };
}

export default async function Add({ params }: PageProps<"/g/[id]/add">) {
  const { id } = await params;
  const user = await requireUser(`/g/${id}/add`);
  const { group, me } = await loadGroupFor(user, id);
  return (
    <Page>
      <TopBar back={`/g/${id}`} title={isTracker(group) ? "Add spend" : "Add expense"} />
      <ExpenseForm groupId={id} members={clientMembers(group, me.id)} meId={me.id} tracker={isTracker(group)} />
    </Page>
  );
}
