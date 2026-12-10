import { requireUser } from "@/lib/session";
import { loadGroupFor, clientMembers } from "@/lib/groups";
import { Page, TopBar } from "@/components/ui";
import { ExpenseForm } from "../expense-form";

export const metadata = { title: "Add expense" };

export default async function Add({ params }: PageProps<"/g/[id]/add">) {
  const { id } = await params;
  const user = await requireUser(`/g/${id}/add`);
  const { group, me } = await loadGroupFor(user, id);
  return (
    <Page>
      <TopBar back={`/g/${id}`} title={group.name} />
      <ExpenseForm groupId={id} members={clientMembers(group, me.id)} meId={me.id} lastSplit={group.lastSplit} />
    </Page>
  );
}
