import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ChevronRight } from "lucide-react";
import { requireUser } from "@/lib/session";
import { loadGroupFor, isTracker, type Member } from "@/lib/groups";
import { formatINR } from "@/lib/money";
import { loadLedger } from "@/lib/ledger";
import { summaryFor } from "@/lib/settlement";
import { Page, TopBar, Avatar } from "@/components/ui";

export const metadata = { title: "Settlement" };

export default async function Settlement({ params, searchParams }: PageProps<"/g/[id]/settle">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/g/${id}/settle`);
  const { group, me } = await loadGroupFor(user, id);
  if (isTracker(group)) redirect(`/g/${id}`); // nothing to settle in a spend tracker
  // Old links (?to= / ?from=) open that person's breakdown.
  const old = [sp.to, sp.from].find((v) => typeof v === "string" && v !== me.id) as string | undefined;
  if (old && group.members.some((m) => m.id === old)) redirect(`/g/${id}/settle/${old}`);

  const { settlement } = await loadLedger(group);
  const my = summaryFor(settlement, me.id);
  const byId = new Map<string, Member>(group.members.map((m) => [m.id, m]));
  const others = settlement.plan.filter((t) => t.from !== me.id && t.to !== me.id);
  const loops = settlement.all.filter((t) => t.loops.length).length;

  return (
    <Page>
      <TopBar back={`/g/${id}`} title="Settlement" />
      <section className="card mt-3 grid grid-cols-2 divide-x divide-line p-0" aria-label="Your total">
        <div className="p-5">
          <p className="inline-flex rounded-full bg-owe-bg px-2.5 py-0.5 text-[0.8rem] font-semibold text-owe">You owe</p>
          <p className="display num mt-2 text-[1.75rem] leading-none">{formatINR(my.owe)}</p>
        </div>
        <div className="p-5">
          <p className="inline-flex rounded-full bg-owed-bg px-2.5 py-0.5 text-[0.8rem] font-semibold text-owed">You get back</p>
          <p className="display num mt-2 text-[1.75rem] leading-none">{formatINR(my.owed)}</p>
        </div>
      </section>

      <section className="mt-7" aria-labelledby="you-h">
        <h2 id="you-h" className="display text-[1.25rem]">With you</h2>
        {my.pay.length + my.get.length === 0 ? (
          <p className="mt-2 text-ink-2">You&apos;re settled with everyone in this group.</p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {[...my.pay, ...my.get].map((t) => {
              const iPay = t.from === me.id;
              const o = byId.get(iPay ? t.to : t.from)!;
              return (
                <li key={t.from + t.to}>
                  <Link href={`/g/${id}/settle/${o.id}`} className="card flex items-center gap-3 px-4 py-3">
                    <Avatar name={o.name} color={o.color} picture={o.picture} size={40} />
                    <div className="min-w-0 flex-1 text-[0.9rem] text-ink-2">
                      {iPay ? <>You pay <strong className="font-semibold text-ink">{o.name}</strong></> : <><strong className="font-semibold text-ink">{o.name}</strong> pays you</>}
                      <div className={`num text-[1.15rem] font-bold ${iPay ? "text-owe" : "text-owed"}`}>{formatINR(t.amount)}</div>
                    </div>
                    <ChevronRight className="size-5 text-muted" aria-label="See breakdown" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {others.length ? (
        <section className="mt-8" aria-labelledby="rest-h">
          <h2 id="rest-h" className="display text-[1.25rem]">Rest of the group</h2>
          <ul className="card mt-3 divide-y divide-line">
            {others.map((t) => {
              const f = byId.get(t.from)!;
              const to = byId.get(t.to)!;
              return (
                <li key={t.from + t.to} className="flex items-center gap-2 px-4 py-3 text-[0.9rem]">
                  <Avatar name={f.name} color={f.color} picture={f.picture} size={26} />
                  <span className="truncate font-medium">{f.name.split(" ")[0]}</span>
                  <ArrowRight className="size-4 shrink-0 text-muted" aria-label="pays" />
                  <Avatar name={to.name} color={to.color} picture={to.picture} size={26} />
                  <span className="min-w-0 flex-1 truncate font-medium">{to.name.split(" ")[0]}</span>
                  <span className="num font-semibold">{formatINR(t.amount)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="mt-8 rounded-[18px] bg-brand-soft p-4 text-sm text-ink-2" aria-label="How amounts are worked out">
        <p className="font-semibold text-ink">How these amounts are worked out</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>For each pair of people, add up what each owes the other from bills, minus payments already made.</li>
          <li>Net it: if you owe Vinay ₹2,000 and he owes you ₹1,000, you pay him ₹1,000.</li>
          <li>Cancel loops: if you owe A, A owes B and B owes you, the smallest amount is dropped from all three{loops ? ` (${loops} ${loops === 1 ? "payment" : "payments"} in this group got smaller this way)` : ""}.</li>
        </ol>
        <p className="mt-2">You only ever pay someone you owe directly, and never more than you owe them.</p>
      </section>
    </Page>
  );
}
