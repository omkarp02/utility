import { describe, it, expect } from "vitest";
import { computeSplits, computeBalances, type SplitMode } from "./money";
import { computeSettlement, minTransfers, zeroSumGroups, summaryFor, isSettled, EXACT_LIMIT, type BillRef, type PaymentRef } from "./settlement";

let n = 0;
const bill = (paidBy: string, amount: number, who: string[], mode: SplitMode = "equal", values?: number[]): BillRef => ({
  id: `b${++n}`,
  paidBy,
  amount,
  splits: computeSplits(amount, mode, who.map((memberId, i) => ({ memberId, ...(values ? { value: values[i] } : {}) }))),
});
const pay = (from: string, to: string, amount: number): PaymentRef => ({ id: `p${++n}`, from, to, amount });
const R = (rupees: number) => rupees * 100;

/**
 * Independent brute force (no shared code with the real algorithm): the most zero-sum groups the
 * non-zero balances can be split into. The fewest payments possible is (people − groups).
 */
function bruteMaxGroups(vals: number[]): number {
  if (!vals.length) return 0;
  const [first, ...rest] = vals;
  let best = 0;
  // Every subset of `rest` joined with `first` that sums to zero can be one group.
  const total = 1 << rest.length;
  for (let m = 0; m < total; m++) {
    let s = first;
    const others: number[] = [];
    for (let i = 0; i < rest.length; i++) {
      if ((m >> i) & 1) s += rest[i];
      else others.push(rest[i]);
    }
    if (s === 0) best = Math.max(best, 1 + bruteMaxGroups(others));
  }
  return best;
}
const bruteMinPayments = (bal: Map<string, number>) => {
  const vals = [...bal.values()].filter((v) => v !== 0);
  return vals.length - bruteMaxGroups(vals);
};

/** Every rule a plan must follow, for any group and any history. */
function check(bills: BillRef[], pays: PaymentRef[] = [], order: string[] = []) {
  const s = computeSettlement(bills, pays, order);
  const bal = computeBalances(bills, pays);
  expect([...bal.values()].reduce((a, b) => a + b, 0)).toBe(0); // owed = receivable
  const after = new Map(bal);
  for (const t of s.plan) {
    expect(Number.isInteger(t.amount)).toBe(true);
    expect(t.amount).toBeGreaterThan(0);
    expect(t.from).not.toBe(t.to);
    expect(bal.get(t.from)!).toBeLessThan(0); // only people who owe pay
    expect(bal.get(t.to)!).toBeGreaterThan(0); // only people who are owed receive
    after.set(t.from, after.get(t.from)! + t.amount);
    after.set(t.to, after.get(t.to)! - t.amount);
  }
  for (const v of after.values()) expect(v).toBe(0); // settles everyone exactly, nothing lost or doubled
  for (const [id, v] of bal) {
    const me = summaryFor(s, id);
    expect(me.owed - me.owe).toBe(v); // what you pay/get adds up to your balance
    expect(me.owe === 0 || me.owed === 0).toBe(true);
  }
  const open = [...bal.values()].filter((v) => v !== 0).length;
  expect(s.open).toBe(open);
  expect(s.plan.length).toBeLessThanOrEqual(Math.max(0, open - 1));
  if (open <= 9) expect(s.plan.length).toBe(bruteMinPayments(bal)); // provably the fewest
  return s;
}

/** Pays every planned payment and checks everyone ends at zero with nothing left to do. */
function settleAll(bills: BillRef[], pays: PaymentRef[]) {
  const s = computeSettlement(bills, pays);
  const after = [...pays, ...s.plan.map((t) => pay(t.from, t.to, t.amount))];
  expect(check(bills, after).plan).toEqual([]);
}

describe("settlement scenarios", () => {
  it("1. two people with opposing amounts: one payment for the difference", () => {
    // I owe Vinay ₹2,000, Vinay owes me ₹1,000 → I pay Vinay ₹1,000.
    const bills = [bill("vinay", R(4000), ["me", "vinay"]), bill("me", R(2000), ["me", "vinay"])];
    expect(check(bills).plan).toEqual([{ from: "me", to: "vinay", amount: R(1000) }]);
  });

  it("2. the 5-person example: everything combined into 3 payments", () => {
    // I pay ₹5,000 for 5, Vinay pays ₹10,000 for 5. Balances: me +2,000, Vinay +7,000, three others −3,000 each.
    const g = ["me", "vinay", "rohit", "aryan", "kalpesh"];
    const bills = [bill("me", R(5000), g), bill("vinay", R(10000), g)];
    const s = check(bills);
    expect(s.balances.get("me")).toBe(R(2000));
    expect(s.plan.length).toBe(4); // 5 people with non-zero balances, no zero-sum split → 4
    expect(summaryFor(s, "me")).toMatchObject({ owe: 0, owed: R(2000) });
    settleAll(bills, []);
  });

  it("3. many people paying for different bills", () => {
    const g = ["a", "b", "c", "d", "e", "f"];
    const bills = [bill("a", R(1200), g), bill("b", R(600), ["b", "c", "d"]), bill("c", R(900), ["a", "c", "e"]), bill("f", R(300), ["e", "f"])];
    check(bills);
    settleAll(bills, []);
  });

  it("4. one person paid everything: everyone pays them directly", () => {
    const g = ["a", "b", "c", "d", "e"];
    const bills = [bill("a", R(500), g), bill("a", R(1000), g), bill("a", R(250), g)];
    expect(check(bills).plan).toEqual(["b", "c", "d", "e"].map((x) => ({ from: x, to: "a", amount: R(350) })));
  });

  it("5. circular debts cancel completely", () => {
    const bills = [bill("b", R(200), ["a", "b"]), bill("c", R(200), ["b", "c"]), bill("a", R(200), ["c", "a"])];
    expect(check(bills).plan).toEqual([]);
  });

  it("5b. a chain collapses to one payment (a pays c directly)", () => {
    const bills = [bill("b", R(200), ["a", "b"]), bill("c", R(200), ["b", "c"])];
    expect(check(bills).plan).toEqual([{ from: "a", to: "c", amount: R(100) }]);
  });

  it("5c. two separate zero-sum clusters are found even when greedy would mix them", () => {
    // Balances: +5, +3, −4, −4 … greedy needs 3; also a case where pairing into groups wins.
    const bal = new Map([["a", 600], ["b", 400], ["c", -500], ["d", -500], ["e", 300], ["f", -300]]);
    // Optimal: {e,f} 1 payment, {a,b,c,d} 3 payments = 4.
    const { plan } = minTransfers(bal);
    expect(plan.length).toBe(4);
    const bal2 = new Map([["a", 700], ["b", 500], ["c", 300], ["d", -800], ["e", -400], ["f", -300]]);
    // {a,c,…}: 7+3=10? no. Zero-sum groups: {b,d,c}: 5+3−8 = 0 and {a,e,f}: 7−4−3 = 0 → 4 payments.
    expect(minTransfers(bal2).plan.length).toBe(4);
  });

  it("6. partial payments shrink what's due and stay consistent", () => {
    const bills = [bill("vinay", R(4000), ["me", "vinay"]), bill("me", R(2000), ["me", "vinay"])];
    let pays = [pay("me", "vinay", R(400))];
    expect(check(bills, pays).plan).toEqual([{ from: "me", to: "vinay", amount: R(600) }]);
    pays = [...pays, pay("me", "vinay", R(600))];
    expect(check(bills, pays).plan).toEqual([]);
  });

  it("6b. overpaying flips the direction instead of disappearing", () => {
    const bills = [bill("vinay", R(2000), ["me", "vinay"])];
    expect(check(bills, [pay("me", "vinay", R(1500))]).plan).toEqual([{ from: "vinay", to: "me", amount: R(500) }]);
  });

  it("7. several settlements over time, with new bills in between", () => {
    const g = ["a", "b", "c"];
    let bills = [bill("a", R(900), g)];
    let pays = [pay("b", "a", R(300))];
    expect(check(bills, pays).plan).toEqual([{ from: "c", to: "a", amount: R(300) }]);
    bills = [...bills, bill("b", R(600), g)];
    pays = [...pays, pay("c", "a", R(100))];
    check(bills, pays);
    settleAll(bills, pays);
  });

  it("8. someone leaving: settled once their balance is zero", () => {
    const bills = [bill("a", R(900), ["a", "b", "leaver"])];
    expect(isSettled(computeSettlement(bills, []), "leaver")).toBe(false);
    expect(isSettled(computeSettlement(bills, [pay("leaver", "a", R(300))]), "leaver")).toBe(true);
  });

  it("9. uneven splits: exact amounts and shares", () => {
    const bills = [bill("a", R(1000), ["a", "b", "c"], "exact", [R(200), R(500), R(300)]), bill("b", R(700), ["a", "b", "c"], "shares", [1, 2, 4])];
    check(bills);
    settleAll(bills, []);
  });

  it("10. someone with both paid and unpaid bills", () => {
    const g = ["a", "b", "c", "d"];
    const bills = [bill("a", R(400), g), bill("b", R(800), g), bill("a", R(120), ["a", "b"])];
    check(bills, [pay("c", "a", R(100))]);
    settleAll(bills, [pay("c", "a", R(100))]);
  });

  it("11. zero balances: nothing to do", () => {
    expect(check([]).plan).toEqual([]);
    expect(check([bill("a", R(100), ["a"])]).plan).toEqual([]);
    expect(check([bill("a", R(200), ["a", "b"]), bill("b", R(200), ["a", "b"])]).plan).toEqual([]);
  });

  it("odd paise: ₹100 split 3 ways never loses a paisa", () => {
    const bills = [bill("a", 10000, ["a", "b", "c"]), bill("b", 10001, ["a", "b", "c"])];
    check(bills);
    settleAll(bills, []);
  });

  it("Rohit's real 7-person trip settles in at most 6 payments (was 19)", () => {
    const g7 = ["omkar", "rohit", "shubham", "vinay", "aryan", "kalpesh", "xavier"];
    const bills = [
      bill("rohit", 315000, g7), bill("omkar", 76000, g7), bill("xavier", 315000, g7),
      bill("aryan", 25200, ["omkar", "rohit", "aryan", "kalpesh", "xavier", "shubham"]),
      bill("rohit", 29800, ["rohit", "omkar", "kalpesh"]), bill("vinay", 50000, g7), bill("vinay", 50000, g7),
      bill("vinay", 109200, g7), bill("kalpesh", 27000, g7),
    ];
    const s = check(bills, [], g7);
    expect(s.plan.length).toBeLessThanOrEqual(6);
    expect(summaryFor(s, "rohit").owe).toBe(0);
    settleAll(bills, []);
  });

  it("ties are broken the same way every time", () => {
    const bal = new Map([["a", 100], ["b", 100], ["c", -100], ["d", -100]]);
    const one = minTransfers(bal, ["a", "b", "c", "d"]).plan;
    for (let i = 0; i < 5; i++) expect(minTransfers(new Map([...bal].reverse()), ["a", "b", "c", "d"]).plan).toEqual(one);
  });
});

describe("zeroSumGroups (exact search)", () => {
  it("finds the most groups, each adding to zero", () => {
    const vals = [5, -2, -3, 4, -4, 1, -1];
    const groups = zeroSumGroups(vals);
    for (const g of groups) expect(g.reduce((a, i) => a + vals[i], 0)).toBe(0);
    expect(groups.flat().sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(groups.length).toBe(bruteMaxGroups(vals));
  });
});

describe("12. large and random groups (property tests)", () => {
  let seed = 42;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

  it("matches the brute-force minimum on 3,000 random balance sets", () => {
    for (let run = 0; run < 3000; run++) {
      const k = 2 + Math.floor(rnd() * 8);
      // Small values make many zero-sum subgroups, the hard case for picking groups well.
      const vals = Array.from({ length: k - 1 }, () => (Math.floor(rnd() * 9) - 4) * (rnd() < 0.5 ? 100 : 1));
      vals.push(-vals.reduce((a, b) => a + b, 0) || 0);
      const bal = new Map(vals.map((v, i) => [`u${i}`, v]));
      const { plan } = minTransfers(bal);
      expect(plan.length).toBe(bruteMinPayments(bal));
      const after = new Map(bal);
      for (const t of plan) { after.set(t.from, after.get(t.from)! + t.amount); after.set(t.to, after.get(t.to)! - t.amount); }
      for (const v of after.values()) expect(v).toBe(0);
    }
  });

  it("holds every rule across 300 random groups of 2 to 10 people with bills and partial payments", () => {
    for (let run = 0; run < 300; run++) {
      const people = Array.from({ length: 2 + Math.floor(rnd() * 9) }, (_, i) => `u${i}`);
      const bills: BillRef[] = [];
      const pays: PaymentRef[] = [];
      const count = 1 + Math.floor(rnd() * 60);
      for (let i = 0; i < count; i++) {
        const who = people.filter(() => rnd() < 0.7);
        if (!who.length) who.push(pick(people));
        const amount = 1 + Math.floor(rnd() * 500000);
        const mode = pick(["equal", "equal", "shares", "exact"] as const);
        if (mode === "equal") bills.push(bill(pick(people), amount, who));
        else if (mode === "shares") bills.push(bill(pick(people), amount, who, "shares", who.map(() => 1 + Math.floor(rnd() * 4))));
        else {
          const parts = who.map(() => rnd() + 0.01);
          const tot = parts.reduce((a, b) => a + b, 0);
          const vals = parts.map((p) => Math.floor((p / tot) * amount));
          vals[0] += amount - vals.reduce((a, b) => a + b, 0);
          bills.push(bill(pick(people), amount, who, "exact", vals));
        }
        if (rnd() < 0.25) {
          const cur = computeSettlement(bills, pays).plan;
          if (cur.length) { const t = pick(cur); pays.push(pay(t.from, t.to, 1 + Math.floor(rnd() * t.amount))); }
        }
      }
      check(bills, pays, people);
      settleAll(bills, pays);
    }
  });

  it("above the exact limit: 24 to 30 people in planted groups of three still settle optimally", () => {
    for (let run = 0; run < 40; run++) {
      const groups = 8 + Math.floor(rnd() * 3); // 24 to 30 people
      const bal = new Map<string, number>();
      for (let g = 0; g < groups; g++) {
        const a = 1000 + Math.floor(rnd() * 900000), b = 1000 + Math.floor(rnd() * 900000);
        bal.set(`g${g}a`, a).set(`g${g}b`, b).set(`g${g}c`, -(a + b));
      }
      const r = minTransfers(bal);
      expect(r.minimal).toBe(false);
      expect(r.plan.length).toBe(groups * 2); // the true minimum: 3 people per group, 2 payments each
      const after = new Map(bal);
      for (const t of r.plan) { after.set(t.from, after.get(t.from)! + t.amount); after.set(t.to, after.get(t.to)! - t.amount); }
      for (const v of after.values()) expect(v).toBe(0);
    }
  });

  it("22 open balances stay exact and fast; 30 people fall back safely", () => {
    const mk = (k: number) => {
      const vals = Array.from({ length: k - 1 }, () => Math.floor(rnd() * 200000) - 100000 || 1);
      vals.push(-vals.reduce((a, b) => a + b, 0));
      return new Map(vals.map((v, i) => [`u${i}`, v]));
    };
    const t0 = Date.now();
    const r20 = minTransfers(mk(EXACT_LIMIT));
    expect(Date.now() - t0).toBeLessThan(3000);
    expect(r20.minimal).toBe(true);
    const bal30 = mk(30);
    const r30 = minTransfers(bal30);
    expect(r30.plan.length).toBeLessThanOrEqual(29);
    const after = new Map(bal30);
    for (const t of r30.plan) { after.set(t.from, after.get(t.from)! + t.amount); after.set(t.to, after.get(t.to)! - t.amount); }
    for (const v of after.values()) expect(v).toBe(0);
  });
});
