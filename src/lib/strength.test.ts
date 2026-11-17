import { describe, expect, it } from "vitest";
import { NEUTRAL_STRENGTH, strengthFromCategory, visualStrength } from "./strength";
import type { Category } from "./types";

describe("strengthFromCategory", () => {
  it("normalizes closeness levels from zero through one", () => {
    expect(([1, 2, 3, 4, 5] as Category[]).map(strengthFromCategory)).toEqual([
      0, 0.25, 0.5, 0.75, 1,
    ]);
  });

  it("clamps out-of-range runtime values", () => {
    expect(strengthFromCategory(0 as Category)).toBe(0);
    expect(strengthFromCategory(9 as Category)).toBe(1);
    expect(strengthFromCategory(Number.NaN as Category)).toBe(0);
  });
});

describe("visualStrength", () => {
  it("is neutral for a relationship the viewer is not part of", () => {
    expect(visualStrength({})).toBe(NEUTRAL_STRENGTH);
  });

  it("is neutral for the viewer's own relationship they have not rated", () => {
    expect(visualStrength({ mine: { closeness: null, kinds: [] } })).toBe(NEUTRAL_STRENGTH);
  });

  it("uses the viewer's own closeness on their own rated relationships", () => {
    expect(visualStrength({ mine: { closeness: 1, kinds: [] } })).toBe(0);
    expect(visualStrength({ mine: { closeness: 5, kinds: [] } })).toBe(1);
  });
});
