import { describe, expect, it } from "vitest";
import { NODE_NEUTRAL } from "./theme";
import {
  activeFilterChips,
  activeFilterCount,
  attributeOptions,
  clearChipFilters,
  clearFilter,
  CLOSENESS_OPTIONS,
  colorForKey,
  EMPTY_FILTERS,
  filterGraphData,
} from "./selectors";
import { CATEGORY, type GraphData } from "./types";

const data: GraphData = {
  people: [
    {
      id: "a",
      name: "A",
      createdAt: "2026-01-01T00:00:00.000Z",
      claimed: true,
      claimToken: "a-token",
      attributes: { major: "Computer Science", year: "2029", residence: "Mudge" },
    },
    {
      id: "b",
      name: "B",
      createdAt: "2026-01-01T00:00:00.000Z",
      claimed: false,
      claimToken: "b-token",
      attributes: { major: " computer science ", year: "2028", residence: "Mudge" },
    },
    {
      id: "c",
      name: "C",
      createdAt: "2026-01-01T00:00:00.000Z",
      claimed: false,
      claimToken: "c-token",
      attributes: { major: "Economics", year: "2029", residence: "Morewood" },
    },
  ],
  relationships: [
    {
      id: "ab",
      personAId: "a",
      personBId: "b",
      mine: { closeness: 3, kinds: [] },
      createdAt: "2026-01-01T00:00:00.000Z",
      proposedByPersonId: "a",
      confirmed: true,
    },
    {
      id: "ac",
      personAId: "a",
      personBId: "c",
      mine: { closeness: 1, kinds: [] },
      createdAt: "2026-01-01T00:00:00.000Z",
      proposedByPersonId: "a",
      confirmed: false,
    },
    {
      id: "bc",
      // Someone else's relationship: the viewer ("a") has no closeness for it.
      personAId: "b",
      personBId: "c",
      createdAt: "2026-01-01T00:00:00.000Z",
      proposedByPersonId: null,
      confirmed: true,
    },
  ],
};

const relationshipIds = (graph: GraphData) =>
  graph.relationships.map((relationship) => relationship.id);

describe("profile graph selectors", () => {
  it("deduplicates and sorts attribute options case-insensitively", () => {
    expect(attributeOptions(data.people, "major")).toEqual([
      "Computer Science",
      "Economics",
    ]);
  });

  it("filters people and removes edges whose endpoints are filtered out", () => {
    const filtered = filterGraphData(data, {
      ...EMPTY_FILTERS,
      major: "computer science",
    });
    expect(filtered.people.map((person) => person.id)).toEqual(["a", "b"]);
    expect(relationshipIds(filtered)).toEqual(["ab"]);
  });

  it("keeps every relationship in the default view", () => {
    expect(EMPTY_FILTERS.minCategory).toBe(CATEGORY.Familiar);
    expect(relationshipIds(filterGraphData(data, EMPTY_FILTERS))).toEqual([
      "ab",
      "ac",
      "bc",
    ]);
  });

  it("hides only the viewer's own ties below the closeness threshold", () => {
    const filtered = filterGraphData(data, {
      ...EMPTY_FILTERS,
      minCategory: CATEGORY.Friend,
    });
    // ac (the viewer rated it Familiar) is removed; ab (Friend) stays; bc is
    // someone else's, so the viewer has no closeness to filter it by.
    expect(relationshipIds(filtered)).toEqual(["ab", "bc"]);
  });

  it("never hides the viewer's own ties they have not rated", () => {
    const unrated: GraphData = {
      ...data,
      relationships: data.relationships.map((relationship) =>
        relationship.id === "ac"
          ? { ...relationship, mine: { closeness: null, kinds: [] } }
          : relationship,
      ),
    };
    const filtered = filterGraphData(unrated, {
      ...EMPTY_FILTERS,
      minCategory: CATEGORY.CloseFriend,
    });
    expect(relationshipIds(filtered)).toEqual(["ac", "bc"]);
  });

  it("keeps everything for All connections", () => {
    const filtered = filterGraphData(data, {
      ...EMPTY_FILTERS,
      minCategory: CATEGORY.Familiar,
    });
    expect(relationshipIds(filtered)).toEqual(["ab", "ac", "bc"]);
  });

  it("offers the four named closeness options", () => {
    expect(CLOSENESS_OPTIONS).toEqual([
      { label: "All connections", value: CATEGORY.Familiar },
      { label: "Mine: Acquaintance or closer", value: CATEGORY.Acquaintance },
      { label: "Mine: Friend or closer", value: CATEGORY.Friend },
      { label: "Mine: Close Friend or closer", value: CATEGORY.CloseFriend },
    ]);
  });

  it("counts active filters relative to the default view", () => {
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0);
    expect(
      activeFilterCount({ ...EMPTY_FILTERS, major: "Economics", year: "2029" }),
    ).toBe(2);
    expect(
      activeFilterCount({ ...EMPTY_FILTERS, minCategory: CATEGORY.Familiar }),
    ).toBe(0);
    expect(
      activeFilterChips({ ...EMPTY_FILTERS, minCategory: CATEGORY.Familiar }),
    ).toEqual([]);
    expect(
      activeFilterCount({
        major: "Economics",
        year: "2029",
        residence: "Mudge",
        minCategory: CATEGORY.CloseFriend,
      }),
    ).toBe(4);
  });

  it("labels active filter chips", () => {
    expect(activeFilterChips(EMPTY_FILTERS)).toEqual([]);
    expect(
      activeFilterChips({
        major: "Computer Science",
        year: "",
        residence: "Mudge",
        minCategory: CATEGORY.Friend,
      }),
    ).toEqual([
      { key: "major", label: "Major: Computer Science" },
      { key: "residence", label: "Residence: Mudge" },
      { key: "minCategory", label: "Mine: Friend or closer" },
    ]);
  });

  it("clears only the requested filter", () => {
    const filters = {
      major: "Economics",
      year: "2029",
      residence: "Mudge",
      minCategory: CATEGORY.CloseFriend,
    } as const;
    expect(clearFilter(filters, "year")).toEqual({ ...filters, year: "" });
    expect(clearFilter(filters, "minCategory")).toEqual({
      ...filters,
      minCategory: CATEGORY.Familiar,
    });
    expect(filters.year).toBe("2029");
  });

  it("clears all chip-backed filters but keeps All connections", () => {
    expect(
      clearChipFilters({
        major: "Economics",
        year: "2029",
        residence: " ",
        minCategory: CATEGORY.Familiar,
      }),
    ).toEqual({
      major: "",
      year: "",
      residence: " ",
      minCategory: CATEGORY.Familiar,
    });
    expect(
      clearChipFilters({
        major: "Economics",
        year: "",
        residence: "Mudge",
        minCategory: CATEGORY.CloseFriend,
      }),
    ).toEqual(EMPTY_FILTERS);
    expect(clearChipFilters(EMPTY_FILTERS)).toEqual(EMPTY_FILTERS);
  });

  it("assigns deterministic colors", () => {
    expect(colorForKey("Computer Science")).toBe(colorForKey("Computer Science"));
    expect(colorForKey("Not set")).toBe(NODE_NEUTRAL);
  });
});
