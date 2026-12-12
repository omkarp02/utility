/**
 * Settlement: the fewest payments that settle a whole group.
 *
 * 1. Balance: for each person, what they paid for bills, minus their shares, plus payments they
 *    sent, minus payments they received. Positive = gets money back, negative = owes. The balances
 *    of a group always add up to zero. All amounts are integer paise, so nothing is lost to rounding.
 *
 * 2. Fewest payments. Only people with a non-zero balance take part (k of them). Split them into
 *    as many separate groups that each add up to zero as possible (m groups). Each group settles
 *    with (its size − 1) payments, and no plan can do better, so the minimum is exactly k − m.
 *    Finding m is NP-hard in general, so:
 *      - first, any two people with exactly opposite balances settle with one payment (always part
 *        of some best plan),
 *      - then, for up to 22 remaining people, an exact search over every subset (2^k states)
 *        finds the largest number of zero-sum groups,
 *      - above 22 (rare: groups hold at most 30 people) it first settles any three people whose
 *        balances cancel, then searches the rest exactly if it fits, else largest debtor pays
 *        largest creditor. Always at most k − 1 payments, but then not proven minimal.
 *    Within a group, the biggest debtor pays the biggest creditor until everyone is at zero.
 *
 * Guarantees, checked by tests: everyone's balance is settled exactly; people who owe only pay and
 * people who are owed only receive; nobody pays more than they owe in total; and (up to 22
 * people with non-zero balances) the number of payments is the smallest possible.
 *
 * Like Splitwise's "simplify debts", this can ask you to pay someone you never shared a bill with:
 * money is combined across the group so fewer payments are needed. The total you pay is always
 * exactly what you owe overall.
 */
import type { ExpenseLike, SettlementLike, Transfer } from "./money";

export type BillRef = ExpenseLike & { id: string };
export type PaymentRef = SettlementLike & { id: string };

export type Settlement = {
  /** Payments that settle the group, biggest first. */
  plan: Transfer[];
  balances: Map<string, number>;
  /** True when the plan is proven to use the fewest payments possible. */
  minimal: boolean;
  /** People with a non-zero balance. */
  open: number;
};

/** Exact search up to this many open balances: 2^22 states, ~37 MB and well under a second. */
export const EXACT_LIMIT = 22;

export function balancesOf(bills: ExpenseLike[], payments: SettlementLike[]): Map<string, number> {
  const b = new Map<string, number>();
  const add = (id: string, v: number) => b.set(id, (b.get(id) ?? 0) + v);
  for (const e of bills) {
    add(e.paidBy, e.amount);
    for (const s of e.splits) add(s.memberId, -s.amount);
  }
  for (const s of payments) {
    add(s.from, s.amount);
    add(s.to, -s.amount);
  }
  return b;
}

/** Largest debtor pays largest creditor, within one set of people whose balances add up to zero. */
function settleGreedy(people: { id: string; v: number; r: number }[]): Transfer[] {
  const cred = people.filter((p) => p.v > 0).map((p) => ({ ...p }));
  const debt = people.filter((p) => p.v < 0).map((p) => ({ ...p, v: -p.v }));
  const order = (a: { v: number; r: number }, b: { v: number; r: number }) => b.v - a.v || a.r - b.r;
  const out: Transfer[] = [];
  while (cred.length && debt.length) {
    cred.sort(order);
    debt.sort(order);
    const c = cred[0], d = debt[0];
    const amount = Math.min(c.v, d.v);
    out.push({ from: d.id, to: c.id, amount });
    c.v -= amount;
    d.v -= amount;
    if (!c.v) cred.shift();
    if (!d.v) debt.shift();
  }
  return out;
}

/**
 * Splits people into the largest number of groups that each add up to zero (exact, 2^k · k).
 * Returns the groups as lists of indexes into `vals`.
 */
export function zeroSumGroups(vals: number[]): number[][] {
  const k = vals.length;
  if (!k) return [];
  const N = 1 << k;
  const sum = new Float64Array(N);
  const best = new Uint8Array(N);
  for (let mask = 1; mask < N; mask++) {
    const low = mask & -mask;
    sum[mask] = sum[mask ^ low] + vals[31 - Math.clz32(low)];
    let b = 0;
    for (let m = mask; m; m &= m - 1) {
      const x = best[mask ^ (m & -m)];
      if (x > b) b = x;
    }
    best[mask] = b + (sum[mask] === 0 ? 1 : 0);
  }
  // Walk back from everyone, removing one person at a time along an optimal path.
  const removed: number[] = [];
  let mask = N - 1;
  while (mask) {
    const z = sum[mask] === 0 ? 1 : 0;
    for (let i = 0; i < k; i++) {
      const bit = 1 << i;
      if (mask & bit && best[mask] === best[mask ^ bit] + z) {
        removed.push(i);
        mask ^= bit;
        break;
      }
    }
  }
  // Add them back in reverse; every time the running total hits zero, a group is complete.
  const groups: number[][] = [];
  let cur: number[] = [];
  let acc = 0;
  for (const i of removed.reverse()) {
    cur.push(i);
    acc += vals[i];
    if (acc === 0) {
      groups.push(cur);
      cur = [];
    }
  }
  if (cur.length) groups.push(cur); // only if balances didn't add up to zero (never in practice)
  return groups;
}

/** The fewest payments that bring every balance to zero. `order` breaks ties (e.g. member order). */
export function minTransfers(balances: Map<string, number>, order: string[] = []): { plan: Transfer[]; minimal: boolean; open: number } {
  const rank = (id: string) => { const i = order.indexOf(id); return i < 0 ? order.length : i; };
  const people = [...balances]
    .filter(([, v]) => v !== 0)
    .map(([id, v]) => ({ id, v, r: rank(id) }))
    .sort((a, b) => a.r - b.r || (a.id < b.id ? -1 : 1));
  const open = people.length;
  const plan: Transfer[] = [];

  // Exactly opposite balances settle with one payment each.
  const left: typeof people = [];
  const used = new Set<number>();
  for (let i = 0; i < people.length; i++) {
    if (used.has(i)) continue;
    const j = people.findIndex((q, idx) => idx > i && !used.has(idx) && q.v === -people[i].v);
    if (j >= 0) {
      used.add(i).add(j);
      const [d, c] = people[i].v < 0 ? [people[i], people[j]] : [people[j], people[i]];
      plan.push({ from: d.id, to: c.id, amount: c.v });
    } else left.push(people[i]);
  }

  let minimal = true;
  let rest = left;
  if (rest.length > EXACT_LIMIT) {
    // Too many for the exact search: first settle any three people whose balances cancel out
    // (one group of three = 2 payments), until the rest fits the exact search. Not proven minimal.
    minimal = false;
    for (;;) {
      if (rest.length <= EXACT_LIMIT) break;
      const at = new Map<number, number[]>();
      rest.forEach((p, i) => at.set(p.v, [...(at.get(p.v) ?? []), i]));
      let found: [number, number, number] | null = null;
      for (let i = 0; i < rest.length && !found; i++)
        for (let j = i + 1; j < rest.length && !found; j++) {
          const l = (at.get(-(rest[i].v + rest[j].v)) ?? []).find((x) => x > j);
          if (l !== undefined) found = [i, j, l];
        }
      if (!found) break;
      plan.push(...settleGreedy(found.map((i) => rest[i])));
      rest = rest.filter((_, i) => !found!.includes(i));
    }
  }
  if (rest.length <= EXACT_LIMIT) {
    for (const g of zeroSumGroups(rest.map((p) => p.v))) plan.push(...settleGreedy(g.map((i) => rest[i])));
  } else {
    plan.push(...settleGreedy(rest));
  }
  const cmp = (x: string, y: string) => rank(x) - rank(y) || (x < y ? -1 : x > y ? 1 : 0);
  plan.sort((a, b) => b.amount - a.amount || cmp(a.from, b.from) || cmp(a.to, b.to));
  return { plan, minimal, open };
}

export function computeSettlement(bills: BillRef[], payments: PaymentRef[], order: string[] = []): Settlement {
  const balances = balancesOf(bills, payments);
  const { plan, minimal, open } = minTransfers(balances, order);
  return { plan, balances, minimal, open };
}

/** One person's view: what they pay and get. With this plan, a person only ever pays or only receives. */
export function summaryFor(s: Settlement, me: string) {
  const pay = s.plan.filter((t) => t.from === me);
  const get = s.plan.filter((t) => t.to === me);
  const sum = (l: Transfer[]) => l.reduce((a, t) => a + t.amount, 0);
  return { pay, get, owe: sum(pay), owed: sum(get) };
}

/** The payment between two people in the plan (either direction), or null. */
export function between(s: Settlement, x: string, y: string): Transfer | null {
  return s.plan.find((t) => (t.from === x && t.to === y) || (t.from === y && t.to === x)) ?? null;
}

/** Someone can leave only when nothing is still to be paid to or by them. */
export const isSettled = (s: Settlement, member: string) => !s.plan.some((t) => t.from === member || t.to === member);
