import { requireUser } from "@/lib/session";
import { Page, TopBar, Avatar } from "@/components/ui";
import { ProfileForm } from "./profile-form";
import { signOut, signOutOtherDevices } from "@/app/actions/profile";
import { ShieldCheck } from "lucide-react";

export const metadata = { title: "Profile" };

export default async function Me() {
  const user = await requireUser("/me");
  return (
    <Page>
      <TopBar back="/groups" />
      <div className="mt-4 flex items-center gap-4">
        <Avatar name={user.name} color={user.color} size={56} />
        <h1 className="display text-[2.5rem]">{user.name}</h1>
      </div>
      {user.email ? <p className="mt-4 flex items-center gap-2 text-sm text-muted"><ShieldCheck className="size-4 text-owed" /> Signed in with Google · {user.email}</p> : null}
      <ProfileForm name={user.name} upiId={user.upiId ?? ""} />

      <section className="mt-12 rule pt-8">
        <h2 className="text-lg font-semibold">Devices</h2>
        <p className="mt-2 text-sm text-ink-2">Lost a phone or used a shared computer? Sign out everywhere except here.</p>
        <form action={signOutOtherDevices} className="mt-4">
          <button className="btn btn-ghost btn-sm">Sign out other devices</button>
        </form>
      </section>

      <form action={signOut} className="mt-12 rule pt-8">
        <button className="btn btn-ghost w-full">Sign out of this device</button>
        <p className="mt-3 text-sm text-muted">Sign back in with Google any time; everything will be there.</p>
      </form>
    </Page>
  );
}
