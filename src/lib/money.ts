// All money is integer paise. Pure functions — no IO, unit-tested.

export type SplitMode = "equal" | "exact" | "shares";
export type Split = { memberId: string; amount: number };
export type Participant = { memberId: string; value?: number }; // value: paise (exact) or weight (shares)

/** Parse "1,20,000.50", "₹450", "450+120.5" into paise. Returns null if invalid. */
export function parseAmount(input: string): number | null {
  const s = input.replace(/[₹,\s]/g, "");
  if (!s) return null;
  const terms = s.split("+");
  let total = 0;
  for (const t of terms) {
    const m = /^(\d{0,9})(?:\.(\d{0,2}))?$/.exec(t);
    if (!m || (m[1] === "" && !m[2])) return null;
    total += Number(m[1] || "0") * 100 + Number((m[2] || "").padEnd(2, "0"));
  }
  return total;
}

export function paiseToInput(paise: number): string {
  const r = paise % 100;
  return r === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

const fmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 0 });
export function formatINR(paise: number, opts: { sign?: boolean } = {}): string {
  const abs = Math.abs(paise);
  const body = abs % 100 === 0 ? fmt.format(abs / 100) : (abs / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sign = paise < 0 ? "−" : opts.sign && paise > 0 ? "+" : "";
  return `${sign}₹${body}`;
}

/** Distribute `total` by integer weights using largest remainder; ties broken by order. */
export function distribute(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) throw new Error("weights must sum > 0");
  const raw = weights.map((w) => (total * w) / sum);
  const base = raw.map(Math.floor);
  let left = total - base.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; left > 0; k = (k + 1) % order.length, left--) base[order[k].i]++;
  return base;
}

export class SplitError extends Error {}

export function computeSplits(total: number, mode: SplitMode, people: Participant[]): Split[] {
  if (!Number.isInteger(total) || total <= 0) throw new SplitError("Amount must be more than zero");
  if (people.length === 0) throw new SplitError("Pick at least one person");
  const ids = new Set(people.map((p) => p.memberId));
  if (ids.size !== people.length) throw new SplitError("Duplicate person in split");

  if (mode === "equal") {
    const amts = distribute(total, people.map(() => 1));
    return people.map((p, i) => ({ memberId: p.memberId, amount: amts[i] }));
  }
  if (mode === "shares") {
    const w = people.map((p) => p.value ?? 0);
    if (w.some((x) => !Number.isInteger(x) || x < 0 || x > 1000)) throw new SplitError("Shares must be whole numbers");
    const kept = people.filter((_, i) => w[i] > 0);
    if (!kept.length) throw new SplitError("Give at least one person a share");
    const amts = distribute(total, kept.map((p) => p.value!));
    return kept.map((p, i) => ({ memberId: p.memberId, amount: amts[i] }));
  }
  // exact
  const kept = people.filter((p) => (p.value ?? 0) > 0);
  if (kept.some((p) => !Number.isInteger(p.value) || p.value! < 0)) throw new SplitError("Invalid amount");
  const sum = kept.reduce((a, p) => a + p.value!, 0);
  if (sum !== total) {
    const diff = total - sum;
    throw new SplitError(diff > 0 ? `${formatINR(diff)} still to assign` : `${formatINR(-diff)} over the total`);
  }
  return kept.map((p) => ({ memberId: p.memberId, amount: p.value! }));
}

export type ExpenseLike = { paidBy: string; amount: number; splits: Split[] };
export type SettlementLike = { from: string; to: string; amount: number };

/** Net per member: positive = should get money back, negative = owes. */
export function computeBalances(expenses: ExpenseLike[], settlements: SettlementLike[]): Map<string, number> {
  const b = new Map<string, number>();
  const add = (id: string, v: number) => b.set(id, (b.get(id) ?? 0) + v);
  for (const e of expenses) {
    add(e.paidBy, e.amount);
    for (const s of e.splits) add(s.memberId, -s.amount);
  }
  for (const s of settlements) {
    add(s.from, s.amount);
    add(s.to, -s.amount);
  }
  return b;
}

export type Transfer = { from: string; to: string; amount: number };

/** Greedy: repeatedly match the largest debtor with the largest creditor. Few transfers, not always minimal. */
export function simplifyDebts(balances: Map<string, number>, order: string[] = []): Transfer[] {
  const rank = (id: string) => { const i = order.indexOf(id); return i < 0 ? 1e9 : i; };
  const cred = [...balances].filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  const debt = [...balances].filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  const out: Transfer[] = [];
  const sort = (a: { id: string; v: number }, b: { id: string; v: number }) => b.v - a.v || rank(a.id) - rank(b.id);
  while (cred.length && debt.length) {
    cred.sort(sort); debt.sort(sort);
    const c = cred[0], d = debt[0];
    const amt = Math.min(c.v, d.v);
    out.push({ from: d.id, to: c.id, amount: amt });
    c.v -= amt; d.v -= amt;
    if (c.v === 0) cred.shift();
    if (d.v === 0) debt.shift();
  }
  return out;
}

export type DatedExpense = ExpenseLike & { id: string; date: string; createdAt: number };

/**
 * What each participant still owes on each expense, derived from their overall balance so it can
 * never disagree with it. Someone whose balance is ≥ 0 is settled everywhere. Someone who owes D
 * has D spread over their most recent shares first (older bills count as paid first).
 * Returns expenseId → (memberId → outstanding paise); members with 0 outstanding are omitted.
 */
export function outstandingByExpense(expenses: DatedExpense[], balances: Map<string, number>): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  const newestFirst = [...expenses].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
  for (const [member, bal] of balances) {
    let due = bal < 0 ? -bal : 0;
    if (!due) continue;
    for (const e of newestFirst) {
      if (e.paidBy === member) continue;
      const share = e.splits.find((s) => s.memberId === member)?.amount ?? 0;
      if (!share) continue;
      const owed = Math.min(share, due);
      if (!out.has(e.id)) out.set(e.id, new Map());
      out.get(e.id)!.set(member, owed);
      due -= owed;
      if (!due) break;
    }
  }
  return out;
}

/** How an expense moves one member's balance: paid minus their share. */
export function effectOn(e: ExpenseLike, member: string): number {
  return (e.paidBy === member ? e.amount : 0) - (e.splits.find((s) => s.memberId === member)?.amount ?? 0);
}

export type Due = { from: string; to: string; amount: number; expenseId?: string };
export type DatedSettlement = SettlementLike & { createdAt: number; expenseId?: string };

/**
 * Direct, per-bill dues: on every bill, each person in the split owes the person who paid it their
 * share. Nothing is combined across people, so you always pay the friend who actually paid.
 *
 * Payments are applied in the order they were made: first to the bill they were made for (if any),
 * then to the oldest bills between those two people. Anything left over (an overpayment, or a share
 * that shrank after an edit) becomes money owed back. Summed per person this always equals their balance.
 */
export function computeDues(expenses: DatedExpense[], settlements: DatedSettlement[]): Due[] {
  const oldestFirst = [...expenses].sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? -1 : 1));
  type Item = { expenseId: string; from: string; to: string; left: number };
  const items: Item[] = [];
  for (const e of oldestFirst)
    for (const s of e.splits) if (s.memberId !== e.paidBy && s.amount > 0) items.push({ expenseId: e.id, from: s.memberId, to: e.paidBy, left: s.amount });

  const refunds = new Map<string, number>(); // "to|from" → amount the receiver owes back
  for (const s of [...settlements].sort((a, b) => a.createdAt - b.createdAt)) {
    let left = s.amount;
    const take = (it: Item) => { const t = Math.min(left, it.left); it.left -= t; left -= t; };
    if (s.expenseId) for (const it of items) if (left && it.expenseId === s.expenseId && it.from === s.from && it.to === s.to) take(it);
    for (const it of items) { if (!left) break; if (it.from === s.from && it.to === s.to && it.left) take(it); }
    if (left) refunds.set(`${s.to}|${s.from}`, (refunds.get(`${s.to}|${s.from}`) ?? 0) + left);
  }

  // A refund someone is owed cancels what they themselves still owe the same person, oldest first.
  for (const [key, amt] of refunds) {
    const [debtor, creditor] = key.split("|");
    let left = amt;
    for (const it of items) { if (!left) break; if (it.from === creditor && it.to === debtor && it.left) { const t = Math.min(left, it.left); it.left -= t; left -= t; } }
    refunds.set(key, left);
  }

  const out: Due[] = items.filter((it) => it.left > 0).map((it) => ({ from: it.from, to: it.to, amount: it.left, expenseId: it.expenseId }));
  for (const [key, amt] of refunds) if (amt > 0) { const [from, to] = key.split("|"); out.push({ from, to, amount: amt }); }
  return out;
}

/** Dues added up per (payer → receiver) pair, biggest first. No netting between different people. */
export function duesByPair(dues: Due[]): Transfer[] {
  const m = new Map<string, Transfer>();
  for (const d of dues) {
    const k = `${d.from}|${d.to}`;
    const t = m.get(k) ?? { from: d.from, to: d.to, amount: 0 };
    t.amount += d.amount;
    m.set(k, t);
  }
  return [...m.values()].filter((t) => t.amount > 0).sort((a, b) => b.amount - a.amount);
}
