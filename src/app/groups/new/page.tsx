import { requireUser } from "@/lib/session";
import { Page, TopBar } from "@/components/ui";
import { NewGroupForm } from "./new-group-form";

export const metadata = { title: "New group" };

export default async function NewGroup() {
  const user = await requireUser("/groups/new");
  return (
    <Page>
      <TopBar back="/groups" />
      <h1 className="display mt-4 text-[2.5rem]">New group</h1>
      <NewGroupForm me={user.name} />
    </Page>
  );
}
