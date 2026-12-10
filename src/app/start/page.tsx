import { redirect } from "next/navigation";
import { getUser } from "@/lib/session";
import { Page, TopBar } from "@/components/ui";
import { GoogleButton } from "@/components/google-button";
import { googleEnabled } from "@/lib/google";

const ERRORS: Record<string, string> = {
  google_cancelled: "Google sign-in was cancelled. Tap the button to try again.",
  google_failed: "Google sign-in didn't work. Try again in a moment.",
  google_state: "That sign-in attempt expired. Try again.",
  google_off: "Sign-in isn't available right now. Try again later.",
};

export const metadata = { title: "Sign in" };

export default async function Start({ searchParams }: PageProps<"/start">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/groups";
  if (await getUser()) redirect(next);
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  return (
    <Page>
      <TopBar back="/" />
      <h1 className="display mt-6 text-[2.5rem]">Sign in to Tab</h1>
      <p className="mt-3 max-w-[38ch] text-ink-2">Your groups and expenses stay with your Google account, so they&apos;re there on any phone or laptop.</p>
      {error ? <p role="alert" className="mt-4 rounded-xl bg-owe-bg px-4 py-3 text-sm text-owe">{error}</p> : null}
      <div className="mt-8">
        {googleEnabled() ? <GoogleButton next={next} className="btn btn-ink w-full" /> : <p className="text-sm text-muted">Sign-in isn&apos;t configured on this server.</p>}
      </div>
      <p className="mt-4 text-sm text-muted">We only use your name and email from Google.</p>
    </Page>
  );
}
