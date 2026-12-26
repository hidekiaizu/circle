import { describe, expect, it } from "vitest";
import { ME, mine, person, tie } from "@/app/preview/fixtures";
import { aboutEntry, directory, searchDirectory, suggestPeople, type Entry } from "./connect";
import type { GraphData } from "./types";

// I know Ann and Mia. Annabel knows both of them, Joanna knows Ann, and
// nobody I know knows Anne or Bo.
const data: GraphData = {
  people: [
    person(ME, "Ann Me"),
    person("ann", "Ann"),
    person("mia", "Mia"),
    person("annabel", "Annabel"),
    person("joanna", "Joanna"),
    person("anne", "Anne"),
    person("bo", "Bo Annex"),
  ],
  relationships: [mine("ann", 3), mine("mia", null), tie("annabel", "ann"), tie("annabel", "mia"), tie("joanna", "ann")],
};
const everyone = directory(data, ME);
const ids = (entries: Entry[]) => entries.map((entry) => entry.person.id);
const entryFor = (id: string) => everyone.find((entry) => entry.person.id === id)!;

it("lists everyone, with my connection to them and how many people we both know", () => {
  expect(ids(everyone)).toEqual(data.people.map(({ id }) => id));
  expect(entryFor("ann").tie?.mine?.closeness).toBe(3);
  expect(entryFor("annabel")).toMatchObject({ tie: undefined, inCommon: 2 });
  expect(entryFor("joanna").inCommon).toBe(1);
});

describe("searching by name", () => {
  const search = (query: string, limit?: number) => ids(searchDirectory(everyone, query, limit));

  it("puts an exact name first, then names that start with it, then later words, then the rest", () => {
    expect(search("ann")).toEqual([
      "ann", // exact
      "annabel", // starts with it, 2 people in common
      ME, // starts with it, nobody in common, then by name
      "anne",
      "bo", // a later word: "Annex"
      "joanna", // inside, despite 1 person in common
    ]);
  });

  it("ignores case, accents, and space around the query", () => {
    expect(search("  ANNA ")).toEqual(["annabel", "joanna"]);
    const accented = directory({ people: [person("ines", "Inés Varga"), person("zoe", "Zoe Fontaine")], relationships: [] }, ME);
    expect(ids(searchDirectory(accented, "ines"))).toEqual(["ines"]);
    expect(ids(searchDirectory(accented, "Zoë"))).toEqual(["zoe"]);
  });

  it("finds nobody for a name that isn't here, and stops at the limit", () => {
    expect(search("zzz")).toEqual([]);
    expect(search("a", 3)).toHaveLength(3);
  });
});

it("suggests people I have no connection or request with, most in common first", () => {
  const others = everyone.filter((entry) => entry.person.id !== ME);
  expect(ids(suggestPeople(others))).toEqual(["annabel", "joanna", "anne", "bo"]);
  expect(suggestPeople(others, 2)).toHaveLength(2);
});

it("says under a name where we stand, or else how many people we both know", () => {
  expect(aboutEntry(entryFor("ann"))).toBe("You know each other");
  expect(aboutEntry(entryFor("annabel"))).toBe("2 people in common");
  expect(aboutEntry(entryFor("joanna"))).toBe("1 person in common");
  expect(aboutEntry(entryFor("bo"))).toBeNull();
  expect(aboutEntry({ person: person("jo", "Jo", false), tie: mine("jo", null, false), inCommon: 0 })).toBe("Not on Circle yet");
});
