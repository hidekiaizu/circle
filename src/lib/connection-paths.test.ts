import { describe, expect, it } from "vitest";
import { confirmedNetwork, connectionOverlay, mutualFriendIds, shortestRoutes } from "./connection-paths";
import { visibleGraph } from "./visibility";
import type { GraphData, Person, Relationship } from "./types";

function person(id: string, claimed = true): Person {
  return { id, name: id, claimed, claimToken: "", createdAt: "" };
}
function tie(a: string, b: string, confirmed = true, id = a + b): Relationship {
  return { id, personAId: a, personBId: b, confirmed, proposedByPersonId: a, createdAt: "" };
}
const people = ["a", "b", "c", "d", "e", "f", "i"].map(id => person(id));
const diamond: GraphData = { people, relationships: [tie("a", "b"), tie("b", "d"), tie("a", "c"), tie("c", "d")] };

describe("connection discovery on a viewer's projection", () => {
  it("shows a direct connection as the unique shortest route even when there are mutual friends", () => {
    const graph = confirmedNetwork({ people, relationships: [...diamond.relationships, tie("d", "a")] });
    expect(shortestRoutes(graph, "a", "d")).toEqual({ routes: [{ people: ["a", "d"], ties: ["da"] }], hasMore: false });
    expect(mutualFriendIds(graph, "a", "d")).toEqual(["b", "c"]);
  });

  it("orders equal shortest routes deterministically through cycles and collapses duplicate and reversed edges", () => {
    const edges = [...diamond.relationships, tie("b", "c"), tie("b", "a", true, "zz"), tie("a", "a")];
    const expected = [{ people: ["a", "b", "d"], ties: ["ab", "bd"] }, { people: ["a", "c", "d"], ties: ["ac", "cd"] }];
    for (const order of [edges, [...edges].reverse()]) {
      expect(shortestRoutes(confirmedNetwork({ people, relationships: order }), "a", "d").routes).toEqual(expected);
    }
  });

  it("returns multiple intermediates and caps the alternatives without counting all paths", () => {
    const edges = ["b", "c", "e", "f"].flatMap(id => [tie("a", id), tie(id, "d")]);
    const graph = confirmedNetwork({ people, relationships: [...edges, tie("d", "i")] });
    const { routes, hasMore } = shortestRoutes(graph, "a", "i");
    expect(routes.map(r => r.people)).toEqual([["a", "b", "d", "i"], ["a", "c", "d", "i"], ["a", "e", "d", "i"]]);
    expect(hasMore).toBe(true);
    expect(mutualFriendIds(graph, "a", "i")).toEqual([]);
  });

  it("handles self, disconnected components, isolated, missing and unclaimed people", () => {
    const graph = confirmedNetwork({ people: [...people, person("placeholder", false)],
      relationships: [...diamond.relationships, tie("e", "f"), tie("a", "placeholder"), tie("a", "missing")] });
    expect(shortestRoutes(graph, "a", "a").routes).toEqual([{ people: ["a"], ties: [] }]);
    expect(mutualFriendIds(graph, "a", "a")).toEqual([]);
    for (const id of ["e", "i", "placeholder", "missing"]) expect(shortestRoutes(graph, "a", id).routes).toEqual([]);
  });

  it("ignores assessments, shared contexts and third-party observations", () => {
    const extra = { people: people.map(p => ({ ...p, attributes: { major: "Music", clubs: ["Choir"] } })),
      relationships: diamond.relationships.map(r => ({ ...r, mine: { closeness: 5 as const, kinds: ["family" as const] } })),
      observations: [tie("a", "d")] };
    const before = shortestRoutes(confirmedNetwork(diamond), "a", "d");
    expect(shortestRoutes(confirmedNetwork(extra), "a", "d")).toEqual(before);
    expect(shortestRoutes(confirmedNetwork(extra), "a", "i").routes).toEqual([]);
  });

  it("uses the actual visibility projection before discovery for two different viewers", () => {
    const profiles = [...people, person("private", false)];
    const ties = [...diamond.relationships, tie("a", "d", false), tie("d", "private", false), tie("d", "i", false)];
    for (const viewer of ["a", "d"]) {
      const visible = visibleGraph(viewer, profiles.map(p => ({ ...p, hasAccount: p.claimed })),
        ties.map(r => ({ ...r, proposedByPersonId: r.personAId, createdAt: new Date(0) })));
      const graph = confirmedNetwork({ people: visible.people,
        relationships: visible.relationships.map(r => ({ ...r, createdAt: r.createdAt.toISOString() })) });
      expect(visible.people.some(p => p.id === "private")).toBe(viewer === "d");
      expect(graph.has("private")).toBe(false);
      expect(shortestRoutes(graph, "a", "d").routes).toHaveLength(2);
      expect(mutualFriendIds(graph, "a", "d")).toEqual(["b", "c"]);
      expect(shortestRoutes(graph, viewer, "i").routes).toEqual([]);
    }
  });

  it("replaces paths and removes mutual highlights on refresh or loss of visibility", () => {
    const project = (data: GraphData, mode: "path" | "mutuals") => {
      const graph = confirmedNetwork(data);
      return connectionOverlay(graph, "a", "d", shortestRoutes(graph, "a", "d").routes[0], mutualFriendIds(graph, "a", "d"), mode);
    };
    expect([...project(diamond, "mutuals").ties].sort()).toEqual(["ab", "ac", "bd", "cd"]);
    const refreshed = { people, relationships: diamond.relationships.map(r => ({ ...r, confirmed: r.id !== "bd" })) };
    expect([...project(refreshed, "path").ties]).toEqual(["ac", "cd"]);
    const hidden = { ...refreshed, people: people.filter(p => p.id !== "c") };
    expect([...project(hidden, "path").ties]).toEqual([]);
    expect([...project(hidden, "mutuals").people]).toEqual(["a", "d"]);
  });

  it("handles a long chain without recursive path enumeration", () => {
    const people = Array.from({ length: 2000 }, (_, i) => person(String(i)));
    const graph = confirmedNetwork({ people, relationships: people.slice(1).map((p, i) => tie(String(i), p.id)) });
    expect(shortestRoutes(graph, "0", "1999").routes[0].people).toHaveLength(2000);
  });
});
