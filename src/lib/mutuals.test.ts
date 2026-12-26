import { describe, expect, it } from "vitest";
import { confirmedNetwork, mutualFriendIds } from "./mutuals";
import { visibleGraph } from "./visibility";
import type { GraphData, Person, Relationship } from "./types";

function person(id: string, claimed = true): Person {
  return { id, name: id, claimed, claimToken: "", createdAt: "" };
}
function tie(a: string, b: string, confirmed = true, id = a + b): Relationship {
  return { id, personAId: a, personBId: b, confirmed, proposedByPersonId: a, createdAt: "" };
}
const people = ["a", "b", "c", "d", "i"].map(id => person(id));
const diamond: GraphData = { people, relationships: [tie("a", "b"), tie("b", "d"), tie("a", "c"), tie("c", "d")] };

describe("mutual friends on a viewer's projection", () => {
  it("finds shared confirmed neighbors, whatever the edge order, direction or duplicates", () => {
    const edges = [...diamond.relationships, tie("d", "a"), tie("b", "a", true, "zz"), tie("a", "a")];
    for (const order of [edges, [...edges].reverse()]) {
      expect(mutualFriendIds(confirmedNetwork({ people, relationships: order }), "a", "d")).toEqual(["b", "c"]);
    }
  });

  it("is empty for self, isolated, missing and unclaimed people", () => {
    const network = confirmedNetwork({ people: [...people, person("placeholder", false)],
      relationships: [...diamond.relationships, tie("b", "placeholder"), tie("b", "missing")] });
    for (const id of ["a", "i", "placeholder", "missing"]) expect(mutualFriendIds(network, "a", id)).toEqual([]);
  });

  it("ignores unconfirmed ties", () => {
    const relationships = diamond.relationships.map(r => ({ ...r, confirmed: r.id !== "bd" }));
    expect(mutualFriendIds(confirmedNetwork({ people, relationships }), "a", "d")).toEqual(["c"]);
  });

  it("never counts private entries or pending ties, for either viewer", () => {
    const profiles = [...people, person("private", false)];
    const ties = [...diamond.relationships, tie("a", "d", false), tie("d", "private", false), tie("d", "i", false)];
    for (const viewer of ["a", "d"]) {
      const visible = visibleGraph(viewer, profiles.map(p => ({ ...p, hasAccount: p.claimed })),
        ties.map(r => ({ ...r, proposedByPersonId: r.personAId, createdAt: new Date(0) })));
      const network = confirmedNetwork({ people: visible.people,
        relationships: visible.relationships.map(r => ({ ...r, createdAt: r.createdAt.toISOString() })) });
      expect(visible.people.some(p => p.id === "private")).toBe(viewer === "d");
      expect(network.has("private")).toBe(false);
      expect(mutualFriendIds(network, "a", "d")).toEqual(["b", "c"]);
    }
  });
});
