import { describe, it, expect } from "vitest";
import { parseAmount, computeSplits, computeBalances, distribute, formatINR, SplitError, effectOn } from "./money";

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

describe("balances", () => {
  it("nets to zero", () => {
    const ex = [
      { paidBy: "a", amount: 3000, splits: computeSplits(3000, "equal", [{ memberId: "a" }, { memberId: "b" }, { memberId: "c" }]) },
      { paidBy: "b", amount: 600, splits: computeSplits(600, "equal", [{ memberId: "b" }, { memberId: "c" }]) },
    ];
    const bal = computeBalances(ex, [{ from: "c", to: "a", amount: 500 }]);
    expect([...bal.values()].reduce((x, y) => x + y)).toBe(0);
    expect(bal.get("a")).toBe(1500);
  });
  it("formats", () => {
    expect(formatINR(12000050)).toBe("₹1,20,000.50");
    expect(formatINR(-56000)).toBe("−₹560");
  });
  it("effectOn", () => {
    const e = { paidBy: "A", amount: 1000, splits: computeSplits(1000, "equal", [{ memberId: "A" }, { memberId: "B" }]) };
    expect(effectOn(e, "A")).toBe(500);
    expect(effectOn(e, "B")).toBe(-500);
    expect(effectOn(e, "Z")).toBe(0);
  });
});
