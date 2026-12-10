import Link from "next/link";
import { Plus, UserRound } from "lucide-react";
import { requireUser } from "@/lib/session";
import { collections } from "@/lib/groups";
import { loadLedger } from "@/lib/ledger";
import { Page, Avatar, Signed } from "@/components/ui";
import { formatINR } from "@/lib/money";
import { googleEnabled } from "@/lib/google";
import { GoogleButton } from "@/components/google-button";

export const metadata = { title: "Your groups" };

export default async function Groups() {
  const user = await requireUser("/groups");
  const { groups } = await collections();
  const list = await groups
    .find({ members: { $elemMatch: { userId: user._id, removed: { $ne: true } } } })
    .sort({ createdAt: -1 })
    .toArray();
  const rows = await Promise.all(
    list.map(async (g) => {
      const me = g.members.find((m) => m.userId?.equals(user._id))!;
      const { balances, expenses } = await loadLedger(g);
      return { g, mine: balances.get(me.id) ?? 0, count: expenses.length, people: g.members.filter((m) => !m.removed) };
    }),
  );
  const owed = rows.filter((r) => r.mine > 0).reduce((a, r) => a + r.mine, 0);
  const owe = rows.filter((r) => r.mine < 0).reduce((a, r) => a - r.mine, 0);

  return (
    <Page>
      <header className="flex h-14 items-center justify-between">
        <span className="text-lg font-semibold tracking-tight">Tab</span>
        <Link href="/me" className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm hover:bg-card" aria-label="Your profile">
          <Avatar name={user.name} color={user.color} size={30} />
          <span className="text-ink-2">{user.name.split(" ")[0]}</span>
        </Link>
      </header>

      {!user.googleSub && googleEnabled() && rows.length > 0 ? (
        <section className="mt-4 flex items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-line">
          <p className="flex-1 text-sm text-ink-2">Your groups are saved only in this browser. Connect Google to keep them if you switch phones.</p>
          <GoogleButton next="/groups" label="Connect" className="btn btn-ghost btn-sm shrink-0" />
        </section>
      ) : null}
      {rows.length === 0 ? (
        <section className="mt-16 rise">
          <h1 className="display text-[2.5rem]">No groups yet.</h1>
          <p className="mt-3 max-w-[38ch] text-ink-2">
            Make one for your next trip, your flat, or the Friday lunch crew. If a friend already made one, open the link they sent.
          </p>
          <Link href="/groups/new" className="btn btn-ink mt-8">
            <Plus className="size-5" /> New group
          </Link>
        </section>
      ) : (
        <>
          <h1 className="display mt-6 text-[2.5rem] leading-tight">
            {owed === 0 && owe === 0 ? (
              "You're all square."
            ) : (
              <>
                {owed > 0 ? <>You get back <span className="num text-owed">{formatINR(owed)}</span></> : null}
                {owed > 0 && owe > 0 ? <br /> : null}
                {owe > 0 ? <>{owed > 0 ? "and owe " : "You owe "}<span className="num text-owe">{formatINR(owe)}</span></> : null}
                .
              </>
            )}
          </h1>
          <ul className="mt-8 rule">
            {rows.map(({ g, mine, count, people }) => (
              <li key={g._id.toHexString()} className="border-b border-line">
                <Link href={`/g/${g._id}`} className="flex items-center gap-4 py-4 hover:bg-card/60">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[1.05rem] font-medium">{g.name}</div>
                    <div className="mt-1 flex items-center gap-2 text-sm text-muted">
                      <span className="flex -space-x-1.5">
                        {people.slice(0, 4).map((m) => (
                          <span key={m.id} className="rounded-full ring-2 ring-paper"><Avatar name={m.name} color={m.color} size={20} /></span>
                        ))}
                      </span>
                      {people.length} {people.length === 1 ? "person" : "people"} · {count} {count === 1 ? "expense" : "expenses"}
                    </div>
                  </div>
                  <div className="text-right text-sm">
                    {mine === 0 ? <span className="text-muted">settled</span> : <Signed paise={mine} className="font-medium" />}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/groups/new" className="btn btn-ghost mt-8 w-full">
            <Plus className="size-5" /> New group
          </Link>
        </>
      )}
      {rows.length === 0 ? null : (
        <Link href="/me" className="mt-10 flex items-center gap-2 text-sm text-muted"><UserRound className="size-4" /> Profile, UPI ID and sign-in link</Link>
      )}
    </Page>
  );
}
