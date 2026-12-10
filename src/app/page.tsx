import Link from "next/link";
import { redirect } from "next/navigation";
import { Camera, Users, ArrowRightLeft } from "lucide-react";
import { getUser } from "@/lib/session";

export default async function Home() {
  if (await getUser()) redirect("/groups");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 pb-10 pt-8">
      <div className="text-lg font-semibold tracking-tight">Tab</div>
      <section className="mt-[18vh] rise">
        <h1 className="display text-[3.25rem] leading-[0.95] sm:text-[4rem]">
          Who paid, who owes,
          <br />
          <em>sorted.</em>
        </h1>
        <p className="mt-5 max-w-[34ch] text-[1.05rem] leading-relaxed text-ink-2">
          Start a group for the trip or the flat, share one link, and add bills as they happen. Tab keeps the running total and tells everyone how to settle.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/start?next=/groups/new" className="btn btn-ink sm:w-auto">
            Start a group
          </Link>
        </div>
        <p className="mt-4 text-sm text-muted">Sign in with Google. Free, no password to remember.</p>
      </section>
      <ul className="mt-auto grid gap-5 pt-16 text-[0.95rem] text-ink-2">
        <li className="flex gap-3"><Camera className="mt-0.5 size-5 shrink-0 text-muted" strokeWidth={1.75} /> Snap the bill, type the total, done. Equal split by default.</li>
        <li className="flex gap-3"><Users className="mt-0.5 size-5 shrink-0 text-muted" strokeWidth={1.75} /> Uneven? Set exact amounts or shares per person.</li>
        <li className="flex gap-3"><ArrowRightLeft className="mt-0.5 size-5 shrink-0 text-muted" strokeWidth={1.75} /> Settle in the fewest payments, straight to their UPI.</li>
      </ul>
    </main>
  );
}
