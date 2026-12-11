import { redirect } from "next/navigation";
import { collections } from "@/lib/groups";
import { getUser } from "@/lib/session";
import { Page, Avatar } from "@/components/ui";
import { JoinForm } from "./join-form";
import { GoogleButton } from "@/components/google-button";
import { googleEnabled } from "@/lib/google";

/** The link preview in WhatsApp etc. names the group and who invited you. */
export async function generateMetadata({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const { groups, users } = await collections();
  const group = await groups.findOne({ inviteToken: token, deletedAt: { $exists: false } }, { projection: { name: 1, createdBy: 1 } });
  if (!group) return { title: "Invite expired", robots: { index: false } };
  const creator = await users.findOne({ _id: group.createdBy }, { projection: { name: 1 } });
  const title = `Join “${group.name}” on Tab`;
  const description = `${creator?.name ?? "A friend"} invited you to split expenses in ${group.name}.`;
  return { title, description, robots: { index: false }, openGraph: { title, description, siteName: "Tab", type: "website" } };
}

export default async function Join({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const { groups, users } = await collections();
  const group = await groups.findOne({ inviteToken: token, deletedAt: { $exists: false } });
  if (!group) {
    return (
      <Page>
        <h1 className="display mt-24 text-[2.5rem]">This invite link has expired.</h1>
        <p className="mt-3 text-ink-2">Someone in the group reset it. Ask them to send you the new link.</p>
      </Page>
    );
  }
  const user = await getUser();
  if (user && group.members.some((m) => m.userId?.equals(user._id) && !m.removed)) redirect(`/g/${group._id}`);
  const creator = await users.findOne({ _id: group.createdBy }, { projection: { name: 1 } });
  const active = group.members.filter((m) => !m.removed);
  const open = active.filter((m) => !m.userId && !m.email).map((m) => ({ id: m.id, name: m.name }));

  return (
    <Page>
      <div className="mt-16 rise">
        <div className="flex -space-x-2">
          {active.slice(0, 6).map((m) => (
            <span key={m.id} className="rounded-full ring-2 ring-paper"><Avatar name={m.name} color={m.color} size={36} /></span>
          ))}
        </div>
        <h1 className="display mt-6 text-[2.75rem] leading-tight">{group.name}</h1>
        <p className="mt-2 text-ink-2">
          {creator?.name ?? "A friend"} invited you to split expenses here. {active.length} {active.length === 1 ? "person" : "people"} so far.
        </p>
      </div>
      {user ? (
        <JoinForm token={token} signedInAs={user.name} open={open} />
      ) : (
        <div className="mt-10">
          {googleEnabled() ? <GoogleButton next={`/join/${token}`} label="Join with Google" className="btn btn-ink w-full" /> : <p className="text-sm text-muted">Sign-in isn&apos;t configured on this server.</p>}
          <p className="mt-3 text-sm text-muted">Sign in once and your share of every bill is saved to your Google account.</p>
        </div>
      )}
    </Page>
  );
}
