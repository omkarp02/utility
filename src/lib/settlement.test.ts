import { describe, it, expect } from "vitest";
import { computeSplits, computeBalances, type SplitMode } from "./money";
import { computeSettlement, buildPairs, cancelLoops, summaryFor, between, isSettled, type BillRef, type PaymentRef } from "./settlement";

let n = 0;
const bill = (paidBy: string, amount: number, who: string[], mode: SplitMode = "equal", values?: number[]): BillRef => ({
  id: `b${++n}`,
  paidBy,
  amount,
  splits: computeSplits(amount, mode, who.map((memberId, i) => ({ memberId, ...(values ? { value: values[i] } : {}) }))),
});
const pay = (from: string, to: string, amount: number): PaymentRef => ({ id: `p${++n}`, from, to, amount });
const R = (rupees: number) => rupees * 100;
const plan = (bills: BillRef[], pays: PaymentRef[] = []) => computeSettlement(bills, pays).plan.map(({ from, to, amount }) => ({ from, to, amount }));

/** Invariants that must hold for any group, any history. */
function checkInvariants(bills: BillRef[], pays: PaymentRef[]) {
  const s = computeSettlement(bills, pays);
  const bal = computeBalances(bills, pays);
  // 1. Each person's net is unchanged by settling.
  const net = new Map<string, number>();
  for (const t of s.plan) {
    net.set(t.from, (net.get(t.from) ?? 0) - t.amount);
    net.set(t.to, (net.get(t.to) ?? 0) + t.amount);
  }
  for (const [id, v] of bal) expect(net.get(id) ?? 0).toBe(v);
  // Money owed equals money receivable, and nothing is lost or counted twice.
  expect([...bal.values()].reduce((a, b) => a + b, 0)).toBe(0);
  const pairs = buildPairs(bills, pays);
  for (const t of s.plan) {
    expect(t.amount).toBeGreaterThan(0);
    expect(Number.isInteger(t.amount)).toBe(true);
    expect(t.from).not.toBe(t.to);
    // 2. Only pay someone you owe directly, and 3. never more than that.
    const p = pairs.get(t.from < t.to ? `${t.from}|${t.to}` : `${t.to}|${t.from}`)!;
    const direct = t.from === p.a ? p.net : -p.net;
    expect(direct).toBeGreaterThanOrEqual(t.amount);
  }
  // At most one transfer per pair, and no loops left.
  const keys = s.plan.map((t) => [t.from, t.to].sort().join("|"));
  expect(new Set(keys).size).toBe(keys.length);
  expect(cancelLoops(s.plan).loops.size).toBe(0);
  return s;
}

/** Pays every transfer in the plan and checks everyone ends square. */
function settleAll(bills: BillRef[], pays: PaymentRef[]) {
  const s = computeSettlement(bills, pays);
  const after = [...pays, ...s.plan.map((t) => pay(t.from, t.to, t.amount))];
  const done = checkInvariants(bills, after);
  expect(done.plan).toEqual([]);
  for (const v of computeBalances(bills, after).values()) expect(v).toBe(0);
}

describe("settlement scenarios", () => {
  it("1. two people with opposing balances net to one payment (Example 1)", () => {
    // I owe Vinay ₹2,000 and Vinay owes me ₹1,000 → I pay Vinay ₹1,000.
    const bills = [bill("vinay", R(4000), ["me", "vinay"]), bill("me", R(2000), ["me", "vinay"])];
    expect(plan(bills)).toEqual([{ from: "me", to: "vinay", amount: R(1000) }]);
    const s = checkInvariants(bills, []);
    const p = s.pairs.get("me|vinay")!;
    expect(p.aOwesB.reduce((a, x) => a + x.amount, 0)).toBe(R(2000));
    expect(p.bOwesA.reduce((a, x) => a + x.amount, 0)).toBe(R(1000));
    settleAll(bills, []);
  });

  it("2. netting across several bills (Example 2)", () => {
    // I pay ₹5,000 for 5: Vinay, Rohit, Aryan (and one more) each owe me ₹1,000.
    // Vinay pays ₹10,000 for 5: I owe Vinay ₹2,000.
    const bills = [bill("me", R(5000), ["me", "vinay", "rohit", "aryan", "kalpesh"]), bill("vinay", R(10000), ["me", "vinay", "rohit", "aryan", "kalpesh"])];
    const p = plan(bills);
    expect(p).toContainEqual({ from: "me", to: "vinay", amount: R(1000) });
    expect(p.filter((t) => t.from === "me")).toEqual([{ from: "me", to: "vinay", amount: R(1000) }]);
    checkInvariants(bills, []);
    settleAll(bills, []);
  });

  it("3. many people contributing to different bills", () => {
    const g = ["a", "b", "c", "d", "e", "f"];
    const bills = [bill("a", R(1200), g), bill("b", R(600), ["b", "c", "d"]), bill("c", R(900), ["a", "c", "e"]), bill("f", R(300), ["e", "f"])];
    checkInvariants(bills, []);
    settleAll(bills, []);
  });

  it("4. one person paying for many bills, everyone owes them", () => {
    const g = ["a", "b", "c", "d", "e"];
    const bills = [bill("a", R(500), g), bill("a", R(1000), g), bill("a", R(250), g)];
    expect(plan(bills)).toEqual(["b", "c", "d", "e"].map((x) => ({ from: x, to: "a", amount: R(350) })));
    settleAll(bills, []);
  });

  it("5. a three-way loop cancels completely", () => {
    // a owes b 100, b owes c 100, c owes a 100.
    const bills = [bill("b", R(200), ["a", "b"]), bill("c", R(200), ["b", "c"]), bill("a", R(200), ["c", "a"])];
    const s = checkInvariants(bills, []);
    expect(s.plan).toEqual([]);
    expect(s.all.every((t) => t.loops.length === 1 && t.loops[0].amount === R(100))).toBe(true);
  });

  it("5b. a loop with uneven amounts only cancels the smallest step", () => {
    // a owes b 300, b owes c 100, c owes a 200 → a pays b 200, c pays a 100.
    const bills = [bill("b", R(600), ["a", "b"]), bill("c", R(200), ["b", "c"]), bill("a", R(400), ["c", "a"])];
    expect(plan(bills)).toEqual([{ from: "a", to: "b", amount: R(200) }, { from: "c", to: "a", amount: R(100) }]);
    settleAll(bills, []);
  });

  it("5c. four-way loop plus a chain never routes money through a stranger", () => {
    // a→b 50, b→c 50, c→d 50, d→a 50 (loop) and e→a 70 (chain). e must still pay a, not anyone else.
    const bills = [bill("b", R(100), ["a", "b"]), bill("c", R(100), ["b", "c"]), bill("d", R(100), ["c", "d"]), bill("a", R(100), ["d", "a"]), bill("a", R(140), ["e", "a"])];
    expect(plan(bills)).toEqual([{ from: "e", to: "a", amount: R(70) }]);
  });

  it("6. partial payments reduce the amount and keep everything consistent", () => {
    const bills = [bill("vinay", R(4000), ["me", "vinay"]), bill("me", R(2000), ["me", "vinay"])];
    let pays = [pay("me", "vinay", R(400))];
    expect(plan(bills, pays)).toEqual([{ from: "me", to: "vinay", amount: R(600) }]);
    pays = [...pays, pay("me", "vinay", R(600))];
    expect(plan(bills, pays)).toEqual([]);
    checkInvariants(bills, pays);
  });

  it("6b. paying too much flips the direction instead of disappearing", () => {
    const bills = [bill("vinay", R(2000), ["me", "vinay"])];
    expect(plan(bills, [pay("me", "vinay", R(1500))])).toEqual([{ from: "vinay", to: "me", amount: R(500) }]);
  });

  it("7. several settlements over time, with new bills in between", () => {
    const g = ["a", "b", "c"];
    let bills = [bill("a", R(900), g)];
    let pays = [pay("b", "a", R(300))];
    expect(plan(bills, pays)).toEqual([{ from: "c", to: "a", amount: R(300) }]);
    bills = [...bills, bill("b", R(600), g)];
    pays = [...pays, pay("c", "a", R(100))];
    checkInvariants(bills, pays);
    settleAll(bills, pays);
  });

  it("8. someone who left still settles what's open; once square they hold nothing", () => {
    const bills = [bill("a", R(900), ["a", "b", "leaver"])];
    const s = computeSettlement(bills, []);
    expect(isSettled(s, "leaver")).toBe(false);
    const s2 = computeSettlement(bills, [pay("leaver", "a", R(300))]);
    expect(isSettled(s2, "leaver")).toBe(true);
    // Zero balance but still in a chain is not settled: x owes m, m owes y.
    const chain = [bill("m", R(200), ["x", "m"]), bill("y", R(200), ["m", "y"])];
    const s3 = computeSettlement(chain, []);
    expect(s3.balances.get("m")).toBe(0);
    expect(isSettled(s3, "m")).toBe(false);
  });

  it("9. uneven splits: exact amounts and shares", () => {
    const bills = [
      bill("a", R(1000), ["a", "b", "c"], "exact", [R(200), R(500), R(300)]),
      bill("b", R(700), ["a", "b", "c"], "shares", [1, 2, 4]),
    ];
    checkInvariants(bills, []);
    settleAll(bills, []);
  });

  it("10. someone with both paid and unpaid bills", () => {
    const g = ["a", "b", "c", "d"];
    const bills = [bill("a", R(400), g), bill("b", R(800), g), bill("a", R(120), ["a", "b"])];
    const pays = [pay("c", "a", R(100))];
    const s = checkInvariants(bills, pays);
    const me = summaryFor(s, "a");
    expect(me.owed - me.owe).toBe(s.balances.get("a"));
    settleAll(bills, pays);
  });

  it("11. zero balances: nobody owes, nothing to do", () => {
    expect(plan([])).toEqual([]);
    expect(plan([bill("a", R(100), ["a"])])).toEqual([]);
    const even = [bill("a", R(200), ["a", "b"]), bill("b", R(200), ["a", "b"])];
    const s = checkInvariants(even, []);
    expect(s.plan).toEqual([]);
    expect(between(s, "a", "b")).toBeNull();
  });

  it("odd paise: ₹100 split 3 ways never loses a paisa", () => {
    const bills = [bill("a", 10000, ["a", "b", "c"]), bill("b", 10001, ["a", "b", "c"])];
    checkInvariants(bills, []);
    settleAll(bills, []);
  });

  it("Rohit's real trip: owes ₹938 on bills, is owed ₹2,898.67; pays nobody, gets ₹1,960.67", () => {
    const g7 = ["omkar", "rohit", "shubham", "vinay", "aryan", "kalpesh", "xavier"];
    const bills = [
      bill("rohit", 315000, g7),
      bill("omkar", 76000, g7),
      bill("xavier", 315000, g7),
      bill("aryan", 25200, ["omkar", "rohit", "aryan", "kalpesh", "xavier", "shubham"].slice(0, 6)),
      bill("rohit", 29800, ["rohit", "omkar", "kalpesh"]),
      bill("vinay", 50000, g7),
      bill("vinay", 50000, g7),
      bill("vinay", 109200, g7),
      bill("kalpesh", 27000, g7),
    ];
    const s = checkInvariants(bills, []);
    const r = summaryFor(s, "rohit");
    expect(r.owe - r.owed + (s.balances.get("rohit") ?? 0)).toBe(0);
    settleAll(bills, []);
  });
});

describe("12. large random groups (property test)", () => {
  // Seeded so failures reproduce.
  let seed = 42;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

  it("holds every rule across 300 random groups of 2 to 10 people", () => {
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
        // Sometimes someone pays part of what the plan says they owe.
        if (rnd() < 0.25) {
          const cur = computeSettlement(bills, pays).plan;
          if (cur.length) {
            const t = pick(cur);
            pays.push(pay(t.from, t.to, 1 + Math.floor(rnd() * t.amount)));
          }
        }
      }
      checkInvariants(bills, pays);
      settleAll(bills, pays);
    }
  });
});
