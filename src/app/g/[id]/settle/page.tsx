import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ChevronRight } from "lucide-react";
import { requireUser } from "@/lib/session";
import { loadGroupFor, isTracker, type Member } from "@/lib/groups";
import { formatINR } from "@/lib/money";
import { loadLedger } from "@/lib/ledger";
import { summaryFor } from "@/lib/settlement";
import { Page, TopBar, Avatar } from "@/components/ui";
import { BalanceBreakdown } from "./breakdown";

export const metadata = { title: "Settlement" };

export default async function Settlement({ params, searchParams }: PageProps<"/g/[id]/settle">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/g/${id}/settle`);
  const { group, me } = await loadGroupFor(user, id);
  if (isTracker(group)) redirect(`/g/${id}`); // nothing to settle in a spend tracker
  // Old links (?to= / ?from=) open that person's page.
  const old = [sp.to, sp.from].find((v) => typeof v === "string" && v !== me.id) as string | undefined;
  if (old && group.members.some((m) => m.id === old)) redirect(`/g/${id}/settle/${old}`);

  const { settlement, expenses, settlements } = await loadLedger(group);
  const my = summaryFor(settlement, me.id);
  const mine = [...my.pay, ...my.get];
  const byId = new Map<string, Member>(group.members.map((m) => [m.id, m]));
  const first = (mid: string) => (mid === me.id ? "You" : (byId.get(mid)?.name ?? "Someone").split(" ")[0]);
  const n = settlement.plan.length;

  return (
    <Page>
      <TopBar back={`/g/${id}`} title="Settlement" />
      <section className="card mt-3 p-5" aria-label="Your total">
        {my.owe ? (
          <><p className="inline-flex rounded-full bg-owe-bg px-2.5 py-0.5 text-[0.8rem] font-semibold text-owe">You owe overall</p><p className="display num mt-2 text-[2.3rem] leading-none">{formatINR(my.owe)}</p></>
        ) : my.owed ? (
          <><p className="inline-flex rounded-full bg-owed-bg px-2.5 py-0.5 text-[0.8rem] font-semibold text-owed">You get back overall</p><p className="display num mt-2 text-[2.3rem] leading-none">{formatINR(my.owed)}</p></>
        ) : (
          <><p className="text-[0.9rem] font-medium text-ink-2">Nothing to pay or collect</p><p className="display mt-1 text-[2rem] leading-none">You&apos;re settled</p></>
        )}
      </section>

      {mine.length ? (
        <section className="mt-7" aria-labelledby="you-h">
          <h2 id="you-h" className="display text-[1.25rem]">{my.owe ? "Who you pay" : "Who pays you"}</h2>
          <ul className="mt-3 space-y-2.5">
            {mine.map((t) => {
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
                    <ChevronRight className="size-5 text-muted" aria-label="Open" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {n ? (
        <section className="mt-8" aria-labelledby="all-h">
          <h2 id="all-h" className="display text-[1.25rem]">Whole group</h2>
          <p className="mt-1 text-sm text-muted">
            {n} {n === 1 ? "payment settles" : "payments settle"} everyone{settlement.minimal ? ", the fewest possible" : ""}.
          </p>
          <ul className="card mt-3 divide-y divide-line">
            {settlement.plan.map((t) => {
              const f = byId.get(t.from)!;
              const to = byId.get(t.to)!;
              const mineRow = t.from === me.id || t.to === me.id;
              return (
                <li key={t.from + t.to} className={`flex items-center gap-2 px-4 py-3 text-[0.9rem] ${mineRow ? "bg-brand-soft" : ""}`}>
                  <Avatar name={f.name} color={f.color} picture={f.picture} size={26} />
                  <span className="truncate font-medium">{first(t.from)}</span>
                  <ArrowRight className="size-4 shrink-0 text-muted" aria-label="pays" />
                  <Avatar name={to.name} color={to.color} picture={to.picture} size={26} />
                  <span className="min-w-0 flex-1 truncate font-medium">{first(t.to)}</span>
                  <span className="num font-semibold">{formatINR(t.amount)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <BalanceBreakdown groupId={id} meId={me.id} members={group.members} expenses={expenses} settlements={settlements} />

      <section className="mt-8 rounded-[18px] bg-brand-soft p-4 text-sm text-ink-2" aria-label="How payments are worked out">
        <p className="font-semibold text-ink">How payments are worked out</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Each person&apos;s total: what they paid for bills, minus their shares, adjusted for payments already made.</li>
          <li>Tab then finds {settlement.minimal ? "the fewest payments" : "a short list of payments"} that bring everyone to zero, like Splitwise&apos;s &ldquo;simplify debts&rdquo;.</li>
        </ol>
        <p className="mt-2">So you might pay someone you didn&apos;t share a bill with. You always pay exactly what you owe overall, never more.</p>
      </section>
    </Page>
  );
}
