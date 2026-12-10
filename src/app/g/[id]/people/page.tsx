import { headers } from "next/headers";
import { requireUser } from "@/lib/session";
import { loadGroupFor } from "@/lib/groups";
import { loadLedger } from "@/lib/ledger";
import { Page, TopBar, Avatar, Signed } from "@/components/ui";
import { InviteCard } from "../invite-card";
import { AddPerson, RemoveButton, RenameGroup, ResetLink } from "./people-forms";

export const metadata = { title: "People" };

export default async function People({ params }: PageProps<"/g/[id]/people">) {
  const { id } = await params;
  const user = await requireUser(`/g/${id}/people`);
  const { group, me } = await loadGroupFor(user, id);
  const { balances } = await loadLedger(group);
  const h = await headers();
  const inviteUrl = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}/join/${group.inviteToken}`;
  const active = group.members.filter((m) => !m.removed);
  const former = group.members.filter((m) => m.removed && (balances.get(m.id) ?? 0) !== 0);

  return (
    <Page>
      <TopBar back={`/g/${id}`} title={group.name} />
      <h1 className="display mt-2 text-[2.5rem]">People</h1>
      <InviteCard url={inviteUrl} groupName={group.name} />

      <ul className="mt-8 rule">
        {[...active, ...former].map((m) => {
          const bal = balances.get(m.id) ?? 0;
          return (
            <li key={m.id} className="flex items-center gap-3 border-b border-line py-3">
              <Avatar name={m.name} color={m.color} size={36} dim={!m.userId || m.removed} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{m.name}{m.id === me.id ? <span className="font-normal text-muted"> (you)</span> : null}</div>
                <div className="text-sm text-muted">{m.removed ? "Left the group" : m.userId ? "Joined" : "Hasn't joined yet"}</div>
              </div>
              <Signed paise={bal} className="text-sm" />
              {!m.removed && bal === 0 && (active.length > 1 || m.id !== me.id) ? (
                <RemoveButton groupId={id} memberId={m.id} label={m.id === me.id ? "Leave" : "Remove"} name={m.name} />
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-sm text-muted">People can be removed once they&apos;re settled up. Their past expenses stay.</p>

      <AddPerson groupId={id} />

      <section className="mt-12 rule pt-8">
        <h2 className="text-lg font-semibold">Group settings</h2>
        <RenameGroup groupId={id} name={group.name} />
        <ResetLink groupId={id} />
      </section>
    </Page>
  );
}
