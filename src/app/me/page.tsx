import { requireUser } from "@/lib/session";
import { Page, TopBar } from "@/components/ui";
import { ProfilePhoto } from "./profile-photo";
import { ProfileForm } from "./profile-form";
import { signOut, signOutOtherDevices } from "@/app/actions/profile";
import { ShieldCheck } from "lucide-react";
import { ThemeSwitch } from "@/components/theme-switch";

export const metadata = { title: "Profile" };

export default async function Me() {
  const user = await requireUser("/me");
  return (
    <Page>
      <TopBar back="/groups" title="Profile" />
      <div className="mt-4 flex items-center gap-4">
        <ProfilePhoto
          userId={user._id.toHexString()}
          name={user.name}
          color={user.color}
          picture={user.picture}
          hasGoogle={!!(user.googlePicture ?? (!user.pictureCustom ? user.picture : undefined))}
          usingGoogle={!!user.picture && user.picture === (user.googlePicture ?? (!user.pictureCustom ? user.picture : undefined))}
        />
        <div className="min-w-0">
          <h2 className="display text-[1.75rem] leading-tight">{user.name}</h2>
          <p className="text-sm text-muted">Tap your photo to change it</p>
        </div>
      </div>
      {user.email ? <p className="mt-4 flex items-center gap-2 text-sm text-muted"><ShieldCheck className="size-4 text-owed" /> Signed in with Google · {user.email}</p> : null}
      <ProfileForm name={user.name} upiId={user.upiId ?? ""} />

      <section className="card mt-10 p-5">
        <h2 className="display text-[1.25rem]">Appearance</h2>
        <p className="mt-2 text-sm text-ink-2">System follows your phone&apos;s light or dark setting.</p>
        <ThemeSwitch />
      </section>

      <section className="card mt-4 p-5">
        <h2 className="display text-[1.25rem]">Devices</h2>
        <p className="mt-2 text-sm text-ink-2">Lost a phone or used a shared computer? Sign out everywhere except here.</p>
        <form action={signOutOtherDevices} className="mt-4">
          <button className="btn btn-ghost btn-sm">Sign out other devices</button>
        </form>
      </section>

      <form action={signOut} className="mt-10">
        <button className="btn btn-ghost w-full">Sign out of this device</button>
        <p className="mt-3 text-sm text-muted">Sign back in with Google any time; everything will be there.</p>
      </form>
    </Page>
  );
}
