import { describe, it, expect } from "vitest";
import { parseAmount, computeSplits, computeBalances, simplifyDebts, distribute, formatINR, SplitError, computeDues, duesByPair } from "./money";

describe("parseAmount", () => {
  it("parses plain, indian commas, decimals, sums", () => {
    expect(parseAmount("450")).toBe(45000);
    expect(parseAmount("1,20,000.50")).toBe(12000050);
    expect(parseAmount("0.29")).toBe(29);
    expect(parseAmount("₹ 12.5")).toBe(1250);
    expect(parseAmount("450+120.5")).toBe(57050);
    expect(parseAmount(".5")).toBe(50);
  });
  it("rejects junk", () => {
    for (const s of ["", "abc", "1.234", "1..2", "+", "12+", "-5"]) expect(parseAmount(s)).toBeNull();
  });
});

describe("distribute / splits", () => {
  it("always sums exactly", () => {
    for (const total of [1, 100, 1001, 99999, 123457]) {
      for (const n of [1, 2, 3, 7]) {
        const r = distribute(total, Array(n).fill(1));
        expect(r.reduce((a, b) => a + b)).toBe(total);
        expect(Math.max(...r) - Math.min(...r)).toBeLessThanOrEqual(1);
      }
    }
  });
  it("gives remainder to earliest members on ties", () => {
    expect(distribute(100, [1, 1, 1])).toEqual([34, 33, 33]);
  });
  it("equal split", () => {
    const s = computeSplits(1000, "equal", [{ memberId: "a" }, { memberId: "b" }, { memberId: "c" }]);
    expect(s.map((x) => x.amount)).toEqual([334, 333, 333]);
  });
  it("shares split drops zero shares", () => {
    const s = computeSplits(1200, "shares", [{ memberId: "a", value: 2 }, { memberId: "b", value: 1 }, { memberId: "c", value: 0 }]);
    expect(s).toEqual([{ memberId: "a", amount: 800 }, { memberId: "b", amount: 400 }]);
  });
  it("exact must sum", () => {
    expect(() => computeSplits(1000, "exact", [{ memberId: "a", value: 600 }, { memberId: "b", value: 300 }])).toThrow(SplitError);
    expect(computeSplits(1000, "exact", [{ memberId: "a", value: 600 }, { memberId: "b", value: 400 }, { memberId: "c", value: 0 }])).toHaveLength(2);
  });
});

describe("balances + simplify", () => {
  it("nets to zero and settles", () => {
    const ex = [
      { paidBy: "a", amount: 3000, splits: computeSplits(3000, "equal", [{ memberId: "a" }, { memberId: "b" }, { memberId: "c" }]) },
      { paidBy: "b", amount: 600, splits: computeSplits(600, "equal", [{ memberId: "b" }, { memberId: "c" }]) },
    ];
    const bal = computeBalances(ex, [{ from: "c", to: "a", amount: 500 }]);
    expect([...bal.values()].reduce((x, y) => x + y)).toBe(0);
    expect(bal.get("a")).toBe(1500);
    const t = simplifyDebts(bal);
    const after = new Map(bal);
    for (const x of t) { after.set(x.from, after.get(x.from)! + x.amount); after.set(x.to, after.get(x.to)! - x.amount); }
    expect([...after.values()].every((v) => v === 0)).toBe(true);
    expect(t.length).toBeLessThanOrEqual(2);
  });
  it("formats", () => {
    expect(formatINR(12000050)).toBe("₹1,20,000.50");
    expect(formatINR(-56000)).toBe("−₹560");
  });
});

import { outstandingByExpense, effectOn } from "./money";

describe("outstanding per expense", () => {
  const mk = (id: string, date: string, paidBy: string, amount: number, people: string[]) => ({
    id, date, createdAt: 0, paidBy, amount,
    splits: computeSplits(amount, "equal", people.map((memberId) => ({ memberId }))),
  });

  it("₹500 split 4 ways, 2 people pay back, then one person is removed: payers owe the difference", () => {
    const a = mk("e1", "2026-12-01", "A", 50000, ["A", "B", "C", "D"]); // 125 each
    const paid = [{ from: "B", to: "A", amount: 12500 }, { from: "C", to: "A", amount: 12500 }];
    let bal = computeBalances([a], paid);
    let o = outstandingByExpense([a], bal);
    expect(o.get("e1")?.get("B")).toBeUndefined(); // settled
    expect(o.get("e1")?.get("C")).toBeUndefined();
    expect(o.get("e1")?.get("D")).toBe(12500);

    // Edit: D removed from the split → 500 / 3 = 166.67, 166.67, 166.66
    const edited = { ...a, splits: computeSplits(50000, "equal", ["A", "B", "C"].map((memberId) => ({ memberId }))) };
    bal = computeBalances([edited], paid);
    o = outstandingByExpense([edited], bal);
    expect(o.get("e1")?.get("B")).toBe(16667 - 12500);
    expect(o.get("e1")?.get("C")).toBe(16666 - 12500);
    expect(o.get("e1")?.get("D")).toBeUndefined();
    expect(bal.get("D") ?? 0).toBe(0);
  });

  it("newest bills stay open first; balance ≥ 0 means settled", () => {
    const e1 = mk("old", "2026-12-01", "A", 2000, ["A", "B"]);
    const e2 = mk("new", "2026-12-05", "A", 4000, ["A", "B"]);
    const bal = computeBalances([e1, e2], [{ from: "B", to: "A", amount: 1500 }]); // B owes 3000-1500
    const o = outstandingByExpense([e1, e2], bal);
    expect(o.get("new")?.get("B")).toBe(1500);
    expect(o.get("old")).toBeUndefined();
  });

  it("effectOn", () => {
    const e = mk("x", "2026-12-01", "A", 1000, ["A", "B"]);
    expect(effectOn(e, "A")).toBe(500);
    expect(effectOn(e, "B")).toBe(-500);
    expect(effectOn(e, "Z")).toBe(0);
  });
});

describe("computeDues: pay the person who paid, per bill", () => {
  const ex = (id: string, paidBy: string, amount: number, who: string[], date = "2026-12-01", createdAt = 1) => ({ id, paidBy, amount, date, createdAt, splits: computeSplits(amount, "equal", who.map((memberId) => ({ memberId }))) });

  it("the reported case: two bills by different people stay separate", () => {
    // Xavier paid 3,150 for 7 (450 each); Aryan paid 252 for 6 (42 each). Me owes each of them directly.
    const people7 = ["me", "x", "a", "r", "p", "q", "s"];
    const d = computeDues([ex("trek", "x", 315000, people7), ex("bags", "a", 25200, people7.slice(0, 6), "2026-12-01", 2)], []);
    const mine = duesByPair(d.filter((t) => t.from === "me"));
    expect(mine).toEqual([{ from: "me", to: "x", amount: 45000 }, { from: "me", to: "a", amount: 4200 }]);
  });

  it("a payment tied to a bill clears exactly that bill", () => {
    const d = computeDues([ex("e1", "x", 30000, ["me", "x", "y"]), ex("e2", "x", 9000, ["me", "x", "y"], "2026-12-02")], [{ from: "me", to: "x", amount: 3000, createdAt: 5, expenseId: "e2" }]);
    expect(d.filter((t) => t.from === "me")).toEqual([{ from: "me", to: "x", amount: 10000, expenseId: "e1" }]);
  });

  it("a shrunken share after paying turns into money owed back, and totals match balances", () => {
    const exps = [ex("e1", "x", 30000, ["me", "x", "y"])]; // 100 each
    const st = [{ from: "me", to: "x", amount: 10000, createdAt: 5, expenseId: "e1" }];
    exps[0] = ex("e1", "x", 30000, ["me", "x", "y", "z"]); // edited: 75 each
    const d = computeDues(exps, st);
    expect(d).toContainEqual({ from: "x", to: "me", amount: 2500 });
    const bal = computeBalances(exps, st);
    for (const id of ["me", "x", "y", "z"]) {
      const net = d.reduce((a, t) => a + (t.to === id ? t.amount : 0) - (t.from === id ? t.amount : 0), 0);
      expect(net).toBe(bal.get(id) ?? 0);
    }
  });
});
