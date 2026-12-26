import { describe, expect, it } from "vitest";
import { ME, mine, person, tie } from "@/app/preview/fixtures";
import { findRelationship, makeId, removeRelationship, renamePerson } from "./store-core";
import type { GraphData } from "./types";

const graph: GraphData = {
  people: [person(ME, "Maya"), person("leo", "Leo"), person("jo", "Jo", false)],
  relationships: [mine("leo", 3), mine("jo", null, false)],
};

it("makes ids that don't repeat", () => {
  const ids = Array.from({ length: 500 }, () => makeId("r"));
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids[0]).toMatch(/^r-/);
});

describe("renaming someone", () => {
  it("changes only them, without the space around the name", () => {
    const next = renamePerson(graph, ME, "  Maya O.  ");
    expect(next.people[0].name).toBe("Maya O.");
    expect(next.people[1]).toBe(graph.people[1]);
    expect(graph.people[0].name).toBe("Maya");
  });

  it("does nothing for an empty or unchanged name, or someone who isn't here", () => {
    expect(renamePerson(graph, ME, "   ")).toBe(graph);
    expect(renamePerson(graph, ME, " Maya ")).toBe(graph);
    expect(renamePerson(graph, "missing", "Maya O.")).toBe(graph);
  });
});

it("finds the relationship between two people, whichever way round", () => {
  expect(findRelationship(graph, ME, "leo")).toBe(graph.relationships[0]);
  expect(findRelationship(graph, "leo", ME)).toBe(graph.relationships[0]);
  expect(findRelationship(graph, "leo", "jo")).toBeUndefined();
});

describe("removing a relationship", () => {
  it("keeps both people if they have joined", () => {
    const next = removeRelationship(graph, graph.relationships[0].id);
    expect(next.relationships).toEqual([graph.relationships[1]]);
    expect(next.people).toEqual(graph.people);
    expect(removeRelationship(graph, "missing")).toBe(graph);
  });

  it("drops someone who hasn't joined, unless another member knows them too", () => {
    const { id } = graph.relationships[1];
    expect(removeRelationship(graph, id).people.map((p) => p.id)).toEqual([ME, "leo"]);
    const shared = { ...graph, relationships: [...graph.relationships, tie("leo", "jo")] };
    expect(removeRelationship(shared, id).people).toEqual(graph.people);
  });
});
