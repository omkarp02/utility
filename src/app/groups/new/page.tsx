import { requireUser } from "@/lib/session";
import { Page, TopBar } from "@/components/ui";
import { NewGroupForm } from "./new-group-form";
import { contactsOf } from "@/lib/contacts";

export const metadata = { title: "New group" };

export default async function NewGroup() {
  const user = await requireUser("/groups/new");
  return (
    <Page>
      <TopBar back="/groups" title="New group" />
      <NewGroupForm contacts={(await contactsOf(user)).map((c) => ({ userId: c.userId, name: c.name, color: c.color, picture: c.picture, emailHint: c.emailHint }))} />
    </Page>
  );
}
