import { describe, expect, it } from "vitest";
import { optimiseOrder, pathCost } from "./optimize";

function lineMatrix(positions: number[]) {
  return positions.map((a) => positions.map((b) => Math.abs(a - b)));
}

function permutations(items: number[]): number[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((p) => [x, ...p]));
}

function randomMatrix(n: number, seed: number) {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pts = Array.from({ length: n }, () => [rand() * 100, rand() * 100]);
  return pts.map((a) => pts.map((b) => Math.hypot(a[0] - b[0], a[1] - b[1])));
}

describe("optimiseOrder", () => {
  it("handles trivial journeys", () => {
    expect(optimiseOrder([[0]], false)).toEqual([]);
    expect(optimiseOrder([[0, 5], [5, 0]], true)).toEqual([1]);
  });

  it("visits stops along a line in order, whatever order they were added", () => {
    const m = lineMatrix([0, 30, 10, 20, 40]);
    expect(optimiseOrder(m, false)).toEqual([2, 3, 1, 4]);
  });

  it("matches brute force on small journeys, one-way and round trip", () => {
    for (let seed = 1; seed < 15; seed++) {
      const m = randomMatrix(7, seed);
      for (const round of [false, true]) {
        const best = Math.min(...permutations([1, 2, 3, 4, 5, 6]).map((p) => pathCost(m, p, round)));
        expect(pathCost(m, optimiseOrder(m, round), round)).toBeCloseTo(best, 9);
      }
    }
  });

  it("returns every stop exactly once on large journeys", () => {
    const m = randomMatrix(30, 7);
    const order = optimiseOrder(m, true);
    expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: 29 }, (_, i) => i + 1));
  });

  it("beats the naive order on large journeys", () => {
    const m = randomMatrix(30, 11);
    const naive = Array.from({ length: 29 }, (_, i) => i + 1);
    expect(pathCost(m, optimiseOrder(m, false), false)).toBeLessThan(pathCost(m, naive, false));
  });
});
