/**
 * Settlement: who pays whom, and why.
 *
 * Follows the three rules Splitwise uses when it simplifies debts:
 *   1. Everyone's net balance stays exactly the same.
 *   2. Nobody ends up paying someone they don't owe directly (no money routed through strangers).
 *   3. Nobody owes more, to anyone, than before.
 *
 * Steps:
 *   1. Pairwise ledger: for each pair of people, add up what each owes the other from bills
 *      (their share of a bill the other paid) and the payments between them.
 *   2. Net each pair: "I owe Vinay ₹2,000, Vinay owes me ₹1,000" becomes "I pay Vinay ₹1,000".
 *   3. Cancel loops: if A owes B, B owes C and C owes A, the smallest amount on the loop is
 *      removed from every step of it, since passing it round changes nobody's balance. Repeats
 *      until no loop is left. Each pass removes at least one payment, and payments only shrink,
 *      so rules 2 and 3 always hold.
 *
 * Fewest transfers overall is NP-hard; with rule 2 this gives one transfer per pair at most, and
 * none that go round in a circle. All amounts are integer paise, so nothing is lost to rounding.
 */
import type { ExpenseLike, SettlementLike, Transfer } from "./money";

export type BillRef = ExpenseLike & { id: string };
export type PaymentRef = SettlementLike & { id: string };

/** Everything between two people. `a` sorts before `b`. */
export type Pair = {
  a: string;
  b: string;
  /** Bills `b` paid where `a` had a share (what a owes b), and the other way round. */
  aOwesB: { billId: string; amount: number }[];
  bOwesA: { billId: string; amount: number }[];
  aPaidB: { paymentId: string; amount: number }[];
  bPaidA: { paymentId: string; amount: number }[];
  /** Positive: a owes b this much after netting. Negative: b owes a. */
  net: number;
};

export type Loop = { path: string[]; amount: number };
/** A transfer to make, with how it was reached. */
export type Settle = Transfer & { pairNet: number; loops: Loop[] };

export type Settlement = {
  pairs: Map<string, Pair>;
  /** What actually needs paying, biggest first. */
  plan: Settle[];
  /** Every pair that netted to a debt, including ones a loop cancelled to ₹0. For breakdowns. */
  all: Settle[];
  balances: Map<string, number>;
};

export const pairKey = (x: string, y: string) => (x < y ? `${x}|${y}` : `${y}|${x}`);
const sum = (l: { amount: number }[]) => l.reduce((t, x) => t + x.amount, 0);

export function buildPairs(bills: BillRef[], payments: PaymentRef[]): Map<string, Pair> {
  const pairs = new Map<string, Pair>();
  const get = (x: string, y: string) => {
    const k = pairKey(x, y);
    let p = pairs.get(k);
    if (!p) {
      const [a, b] = x < y ? [x, y] : [y, x];
      p = { a, b, aOwesB: [], bOwesA: [], aPaidB: [], bPaidA: [], net: 0 };
      pairs.set(k, p);
    }
    return p;
  };
  for (const e of bills) {
    for (const s of e.splits) {
      if (s.memberId === e.paidBy || s.amount <= 0) continue;
      const p = get(s.memberId, e.paidBy);
      (s.memberId === p.a ? p.aOwesB : p.bOwesA).push({ billId: e.id, amount: s.amount });
    }
  }
  for (const s of payments) {
    if (s.from === s.to || s.amount <= 0) continue;
    const p = get(s.from, s.to);
    (s.from === p.a ? p.aPaidB : p.bPaidA).push({ paymentId: s.id, amount: s.amount });
  }
  for (const p of pairs.values()) p.net = sum(p.aOwesB) - sum(p.bOwesA) - sum(p.aPaidB) + sum(p.bPaidA);
  return pairs;
}

/** Removes every loop from a set of debts, keeping each person's net the same. Deterministic. */
export function cancelLoops(debts: Transfer[]): { edges: Map<string, number>; loops: Map<string, Loop[]> } {
  const edges = new Map<string, number>(); // "from>to" → amount
  for (const d of debts) if (d.amount > 0) edges.set(`${d.from}>${d.to}`, (edges.get(`${d.from}>${d.to}`) ?? 0) + d.amount);
  const loops = new Map<string, Loop[]>();
  const out = () => {
    const m = new Map<string, string[]>();
    for (const k of [...edges.keys()].sort()) { const [f, t] = k.split(">"); m.set(f, [...(m.get(f) ?? []), t]); }
    return m;
  };
  for (;;) {
    const adj = out();
    let cycle: string[] | null = null;
    const state = new Map<string, 1 | 2>(); // 1 = on the current path, 2 = done
    const stack: string[] = [];
    const dfs = (n: string): boolean => {
      state.set(n, 1);
      stack.push(n);
      for (const t of adj.get(n) ?? []) {
        if (state.get(t) === 1) { cycle = stack.slice(stack.indexOf(t)); return true; }
        if (!state.has(t) && dfs(t)) return true;
      }
      stack.pop();
      state.set(n, 2);
      return false;
    };
    for (const n of [...adj.keys()].sort()) if (!state.has(n) && dfs(n)) break;
    if (!cycle) break;
    const c: string[] = cycle;
    const steps = c.map((f, i) => `${f}>${c[(i + 1) % c.length]}`);
    const amount = Math.min(...steps.map((k) => edges.get(k)!));
    for (const k of steps) {
      const left = edges.get(k)! - amount;
      if (left) edges.set(k, left); else edges.delete(k);
      loops.set(k, [...(loops.get(k) ?? []), { path: [...c], amount }]);
    }
  }
  return { edges, loops };
}

export function computeSettlement(bills: BillRef[], payments: PaymentRef[]): Settlement {
  const pairs = buildPairs(bills, payments);
  const debts: Transfer[] = [];
  for (const p of pairs.values()) {
    if (p.net > 0) debts.push({ from: p.a, to: p.b, amount: p.net });
    else if (p.net < 0) debts.push({ from: p.b, to: p.a, amount: -p.net });
  }
  const { edges, loops } = cancelLoops(debts);
  const plan: Settle[] = [];
  // Keep every pair that a loop touched too, so its breakdown can show the cancellation.
  for (const d of debts) {
    const k = `${d.from}>${d.to}`;
    plan.push({ from: d.from, to: d.to, amount: edges.get(k) ?? 0, pairNet: d.amount, loops: loops.get(k) ?? [] });
  }
  const balances = new Map<string, number>();
  for (const e of bills) {
    balances.set(e.paidBy, (balances.get(e.paidBy) ?? 0) + e.amount);
    for (const s of e.splits) balances.set(s.memberId, (balances.get(s.memberId) ?? 0) - s.amount);
  }
  for (const s of payments) {
    balances.set(s.from, (balances.get(s.from) ?? 0) + s.amount);
    balances.set(s.to, (balances.get(s.to) ?? 0) - s.amount);
  }
  return {
    pairs,
    all: plan,
    plan: plan.filter((t) => t.amount > 0).sort((x, y) => y.amount - x.amount || (x.from + x.to < y.from + y.to ? -1 : 1)),
    balances,
  };
}

/** One person's view: what they pay and get, with every pair that still has something to settle. */
export function summaryFor(s: Settlement, me: string) {
  const pay = s.plan.filter((t) => t.from === me);
  const get = s.plan.filter((t) => t.to === me);
  return { pay, get, owe: sum(pay), owed: sum(get) };
}

/** The netted debt between two people (either direction), or null when they never owed each other. */
export function between(s: Settlement, x: string, y: string): Settle | null {
  return s.all.find((t) => (t.from === x && t.to === y) || (t.from === y && t.to === x)) ?? null;
}

/** Someone can leave only when nothing is still to be paid to or by them. */
export const isSettled = (s: Settlement, member: string) => !s.plan.some((t) => t.from === member || t.to === member);
