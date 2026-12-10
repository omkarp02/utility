import { headers } from "next/headers";
import { requireUser } from "@/lib/session";
import { Page, TopBar, Avatar } from "@/components/ui";
import { ProfileForm, LoginLink } from "./profile-form";
import { signOut, signOutOtherDevices } from "@/app/actions/profile";
import { GoogleButton } from "@/components/google-button";
import { googleEnabled } from "@/lib/google";
import { ShieldCheck } from "lucide-react";

export const metadata = { title: "Profile" };

export default async function Me() {
  const user = await requireUser("/me");
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  return (
    <Page>
      <TopBar back="/groups" />
      <div className="mt-4 flex items-center gap-4">
        <Avatar name={user.name} color={user.color} size={56} />
        <h1 className="display text-[2.5rem]">{user.name}</h1>
      </div>
      {user.googleSub ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-owed"><ShieldCheck className="size-4" /> Signed in with Google{user.email ? <span className="text-muted"> · {user.email}</span> : null}</p>
      ) : googleEnabled() ? (
        <section className="mt-6 rounded-2xl bg-owe-bg p-5">
          <h2 className="font-semibold text-owe">Don&apos;t lose your history</h2>
          <p className="mt-1 text-sm text-ink-2">Right now this profile lives only in this browser. Connect Google to open your groups and expenses on any device.</p>
          <GoogleButton next="/me" label="Connect Google" className="btn btn-ink btn-sm mt-4" />
        </section>
      ) : null}
      <ProfileForm name={user.name} upiId={user.upiId ?? ""} />

      <section className="mt-12 rule pt-8">
        <h2 className="text-lg font-semibold">Sign in on another device</h2>
        <p className="mt-2 text-sm text-ink-2">
          There&apos;s no password. Open this private link on your other phone or laptop. Keep it to yourself, since anyone with it can use your profile.
        </p>
        <LoginLink url={`${origin}/k/${user.loginKey}`} />
        <form action={signOutOtherDevices} className="mt-4">
          <button className="link text-sm text-muted">Lost a phone? Sign out other devices and make a new link</button>
        </form>
      </section>

      <form action={signOut} className="mt-12 rule pt-8">
        <button className="btn btn-ghost w-full">Sign out of this device</button>
        <p className="mt-3 text-sm text-muted">
          {user.googleSub ? "Sign back in with Google any time; everything will be there." : "Connect Google or save your sign-in link first, or you won't be able to get back into this profile."}
        </p>
      </form>
    </Page>
  );
}
