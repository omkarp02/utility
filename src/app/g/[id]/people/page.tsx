import { headers } from "next/headers";
import { requireUser } from "@/lib/session";
import { loadGroupFor, isTracker } from "@/lib/groups";
import { loadLedger } from "@/lib/ledger";
import { Page, TopBar, Avatar, Signed } from "@/components/ui";
import { InviteCard } from "../invite-card";
import { Orbit } from "@/components/orbit";
import { contactsOf, maskEmail } from "@/lib/contacts";
import { AddPeople, ArchiveButton, ClaimButton, DeleteGroup, RemoveButton, RestoreButton, RenameGroup, ResetLink } from "./people-forms";

export const metadata = { title: "People" };

export default async function People({ params }: PageProps<"/g/[id]/people">) {
  const { id } = await params;
  const user = await requireUser(`/g/${id}/people`);
  const { group, me } = await loadGroupFor(user, id);
  const { balances } = await loadLedger(group);
  const contacts = await contactsOf(user, group);
  const tracker = isTracker(group);
  const h = await headers();
  const inviteUrl = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}/join/${group.inviteToken}`;
  const active = group.members.filter((m) => !m.removed);
  const former = group.members.filter((m) => m.removed && !m.mergedInto);
  const isCreator = group.createdBy.equals(user._id);
  const creatorMember = group.members.find((m) => m.userId?.equals(group.createdBy));

  return (
    <Page>
      <TopBar back={`/g/${id}`} title="People" />
      <div className="mt-2 px-4">
        <Orbit faces={active} addHref="#invite" addLabel="Invite people" size={300} base={58} />
      </div>
      <p className="mt-4 text-center text-[0.9rem] text-ink-2">{active.length} in <strong className="font-semibold text-ink">{group.name}</strong></p>
      <div id="invite" className="scroll-mt-4"><InviteCard url={inviteUrl} groupName={group.name} /></div>

      <ul className="card mt-6 divide-y divide-line px-4">
        {[...active, ...former].map((m) => {
          const bal = tracker ? 0 : (balances.get(m.id) ?? 0);
          return (
            <li key={m.id} className="flex items-center gap-3 py-3.5">
              <Avatar name={m.name} color={m.color} picture={m.picture} size={44} dim={m.removed} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{m.name}{m.id === me.id ? <span className="font-normal text-muted"> (you)</span> : null}</div>
                <div className="text-sm text-muted">{m.removed ? "Left the group" : m.id === creatorMember?.id ? "Created the group" : m.userId ? "Joined" : m.email ? `Invited · ${maskEmail(m.email)}` : "Hasn't joined yet"}</div>
              </div>
              {tracker ? null : <Signed paise={bal} className="text-sm" />}
              {m.removed ? (
                isCreator ? <RestoreButton groupId={id} memberId={m.id} name={m.name} /> : null
              ) : !m.userId ? (
                <div className="flex flex-col items-end gap-1">
                  {m.email ? null : <ClaimButton groupId={id} placeholderId={m.id} name={m.name} />}
                  {isCreator && bal === 0 ? <RemoveButton groupId={id} memberId={m.id} label="Remove" name={m.name} /> : null}
                </div>
              ) : bal !== 0 ? null : m.id === me.id ? (
                isCreator ? null : <RemoveButton groupId={id} memberId={m.id} label="Leave" name={m.name} />
              ) : isCreator ? (
                <RemoveButton groupId={id} memberId={m.id} label="Remove" name={m.name} />
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-sm text-muted">
        {isCreator
          ? tracker ? "Removing someone keeps the spends they logged. You can add them back any time." : "You can remove people once they're settled up. Their past expenses stay, and you can add them back any time."
          : `Only ${creatorMember?.name ?? "the group creator"} can remove people. You can leave once you're settled up.`}
      </p>

      <AddPeople groupId={id} contacts={contacts.map((c) => ({ userId: c.userId, name: c.name, color: c.color, picture: c.picture, emailHint: c.emailHint }))} />

      <section className="card mt-10 p-5">
        <h2 className="display text-[1.25rem]">Group settings</h2>
        {isCreator ? (
          <>
            <RenameGroup groupId={id} name={group.name} />
            <ResetLink groupId={id} />
          </>
        ) : null}
        <ArchiveButton groupId={id} archived={!!me.archived} />
        {isCreator ? <DeleteGroup groupId={id} name={group.name} settled={tracker || group.members.every((m) => (balances.get(m.id) ?? 0) === 0)} /> : null}
      </section>
    </Page>
  );
}
