import Link from "next/link";
import { redirect } from "next/navigation";
import { Camera, Users, ArrowRightLeft } from "lucide-react";
import { getUser } from "@/lib/session";

const POINTS = [
  { Icon: Camera, tile: "bg-[#ffd9c2] text-[#8a3a12]", title: "Snap it, split it", text: "Photo of the bill, type the total, tap who was there. Equal split by default." },
  { Icon: Users, tile: "bg-[#dcd3ff] text-[#46309e]", title: "Uneven? Easy", text: "Set exact amounts or shares per person when someone had more." },
  { Icon: ArrowRightLeft, tile: "bg-[#c8f0dc] text-[#0f5e3e]", title: "Settle on UPI", text: "Fewest payments possible, straight to their UPI app." },
];

export default async function Home() {
  if (await getUser()) redirect("/groups");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 pb-10 pt-[max(env(safe-area-inset-top),1rem)]">
      <section className="hero-blue rise pb-9">
        <div className="flex h-14 items-center">
          <span className="display text-[1.5rem] text-white">tab</span>
        </div>
        <h1 className="display mt-8 text-[3rem] text-white sm:text-[3.6rem]">
          Who paid, who owes, sorted.
        </h1>
        <p className="mt-4 max-w-[34ch] text-[1.05rem] leading-relaxed text-on-brand-2">
          Start a group for the trip or the flat, share one link, and add bills as they happen. Tab keeps the running total and tells everyone how to settle.
        </p>
        <Link href="/start?next=/groups/new" className="btn btn-white mt-8 h-14 w-full text-[1.05rem] sm:w-auto">
          Start a group
        </Link>
        <p className="mt-3 text-sm text-on-brand-2">Sign in with Google. Free, no password to remember.</p>
      </section>

      <ul className="mt-8 space-y-3">
        {POINTS.map(({ Icon, tile, title, text }) => (
          <li key={title} className="card flex items-start gap-4 p-4">
            <span className={`grid size-12 shrink-0 place-items-center rounded-[18px] ${tile}`}><Icon className="size-5" strokeWidth={2} aria-hidden /></span>
            <div>
              <h2 className="display text-[1.1rem]">{title}</h2>
              <p className="mt-0.5 text-[0.92rem] text-ink-2">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
