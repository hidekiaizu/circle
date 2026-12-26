import { describe, expect, it } from "vitest";
import { ME, mine, person, tie } from "@/app/preview/fixtures";
import { focusNodeIds, lineWidth, neighborsOf, tiesOf, toForceGraphData } from "./graph";
import { NEUTRAL_STRENGTH, strengthFromCategory } from "./strength";
import type { Category, GraphData } from "./types";

const data: GraphData = {
  people: [person(ME, "Alice"), person("bob", "Bob"), person("cara", "Cara"), person("devon", "Devon")],
  relationships: [mine("bob", 3), mine("cara", 5), tie("bob", "cara"), tie("cara", "devon")],
};
const names = (id: string, graph = data) => neighborsOf(id, graph).map((neighbor) => neighbor.person.name);

describe("who someone knows", () => {
  it("lists my closest connections first", () => {
    expect(names(ME)).toEqual(["Cara", "Bob"]);
  });

  it("puts equally close and unrated ones in order of name, after those I rated", () => {
    expect(names(ME, { ...data, relationships: [mine("devon", null), mine("cara", null), mine("bob", 1)] })).toEqual(["Bob", "Cara", "Devon"]);
    expect(names("cara")).toEqual(["Alice", "Bob", "Devon"]);
  });

  it("is empty for someone without connections, or whose other end isn't visible", () => {
    expect(names(ME, { people: data.people, relationships: [] })).toEqual([]);
    expect(names(ME, { people: data.people, relationships: [mine("ghost", 3)] })).toEqual([]);
  });
});

it("finds my own connections by the other person, whichever way round they are stored", () => {
  const { relationships } = data;
  const ties = tiesOf({ ...data, relationships: [...relationships, { ...tie("devon", ME), confirmed: false }] }, ME);
  expect([...ties.keys()]).toEqual(["bob", "cara", "devon"]);
  expect(ties.get("bob")).toBe(relationships[0]);
  expect(tiesOf(data, null).size).toBe(0);
});

it("focuses on someone and the people directly around them", () => {
  const graph = toForceGraphData(data);
  expect([...focusNodeIds(ME, graph)].sort()).toEqual(["bob", "cara", ME]);
  graph.links[0].source = graph.nodes[0]; // As the simulation leaves them.
  expect([...focusNodeIds("bob", graph)].sort()).toEqual(["bob", "cara", ME]);
});

it("gives each level of closeness a line of its own, in whole pixels", () => {
  expect(([1, 2, 3, 4, 5] as Category[]).map((level) => lineWidth(strengthFromCategory(level)))).toEqual([1, 2, 3, 4, 5]);
});

describe("toForceGraphData", () => {
  it("gives everyone a different place before the simulation starts", () => {
    const { nodes } = toForceGraphData(data);
    expect(nodes.every((node) => Number.isFinite(node.x) && Number.isFinite(node.y))).toBe(true);
    expect(new Set(nodes.map((node) => `${node.x},${node.y}`)).size).toBe(nodes.length);
  });

  it("draws my own relationships with my own closeness, and all others alike", () => {
    const { links } = toForceGraphData(data);
    expect(links.map((link) => link.strength)).toEqual([0.5, 1, NEUTRAL_STRENGTH, NEUTRAL_STRENGTH]);
  });

  it("puts nothing on a link beyond its ends, drawn strength, and confirmation", () => {
    for (const link of toForceGraphData(data).links) {
      expect(Object.keys(link).sort()).toEqual(["confirmed", "id", "source", "strength", "target"]);
    }
  });

  it("is not affected by having people in common", () => {
    // Shared context must never make a relationship look stronger.
    const triangle = [mine("bob", 2), mine("cara", 2), tie("bob", "cara")];
    expect(toForceGraphData({ ...data, relationships: triangle }).links[0].strength).toBe(0.25);
  });

  it("keeps who hasn't joined and what isn't confirmed", () => {
    const graph = toForceGraphData({ people: [person(ME, "Alice"), person("jo", "Jo", false)], relationships: [mine("jo", null, false)] });
    expect(graph.nodes[1].claimed).toBe(false);
    expect(graph.links[0].confirmed).toBe(false);
  });

  it("drops links to people who aren't there", () => {
    expect(toForceGraphData({ people: [person(ME, "Alice")], relationships: [mine("ghost", 3)] }).links).toEqual([]);
  });
});
