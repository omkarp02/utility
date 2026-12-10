import { redirect } from "next/navigation";
import { getUser } from "@/lib/session";
import { Page, TopBar } from "@/components/ui";
import { StartForm } from "./start-form";
import { GoogleButton, OrDivider } from "@/components/google-button";
import { googleEnabled } from "@/lib/google";

const ERRORS: Record<string, string> = {
  google_cancelled: "Google sign-in was cancelled. Try again, or continue with just your name.",
  google_failed: "Google sign-in didn't work. Try again in a moment.",
  google_state: "That sign-in link expired. Try again.",
  google_off: "Google sign-in isn't set up yet. Continue with your name for now.",
};

export const metadata = { title: "Your name" };

export default async function Start({ searchParams }: PageProps<"/start">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/groups";
  if (await getUser()) redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/groups");
  return (
    <Page>
      <TopBar back="/" />
      <h1 className="display mt-6 text-[2.5rem]">What should friends call you?</h1>
      {typeof sp.error === "string" && ERRORS[sp.error] ? <p role="alert" className="mt-3 text-sm text-owe">{ERRORS[sp.error]}</p> : null}
      {googleEnabled() ? (
        <div className="mt-8">
          <GoogleButton next={next} className="btn btn-ink w-full" />
          <p className="mt-3 text-sm text-muted">Your groups and expenses stay with your Google account, on any phone or laptop.</p>
          <OrDivider />
        </div>
      ) : null}
      {sp.expired ? <p className="mt-3 text-sm text-owe">That login link no longer works. Start fresh, or ask yourself for the new link from your other device.</p> : null}
      <div className={googleEnabled() ? "" : "mt-8"}><StartForm next={next} /></div>
    </Page>
  );
}
