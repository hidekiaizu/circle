import { describe, expect, it } from "vitest";
import { placeholderSteward, visibleGraph, type VisibilityTie } from "./visibility";

const member = (id: string) => ({ id, hasAccount: true });
const placeholder = (id: string) => ({ id, hasAccount: false });

let clock = 0;
function tie(
  a: string,
  b: string,
  options: { confirmed?: boolean; proposedBy?: string } = {},
): VisibilityTie {
  clock += 1;
  return {
    id: `r-${a}-${b}`,
    personAId: a,
    personBId: b,
    proposedByPersonId: options.proposedBy ?? a,
    confirmed: options.confirmed ?? false,
    createdAt: new Date(2026, 0, 1, 0, 0, clock),
  };
}

describe("visibleGraph", () => {
  const people = [member("ann"), member("ben"), member("cat"), placeholder("ghost")];
  const relationships = [
    tie("ann", "ben", { confirmed: true }),
    tie("ann", "cat"),
    tie("ben", "ghost"),
  ];
  const idsFor = (viewer: string) => {
    const graph = visibleGraph(viewer, people, relationships);
    return {
      people: graph.people.map((person) => person.id),
      relationships: graph.relationships.map((relationship) => relationship.id),
    };
  };

  it("shows confirmed relationships to every member", () => {
    for (const viewer of ["ann", "ben", "cat"]) {
      expect(idsFor(viewer).relationships).toContain("r-ann-ben");
    }
  });

  it("hides an unconfirmed relationship from members who are not part of it", () => {
    expect(idsFor("ben").relationships).not.toContain("r-ann-cat");
  });

  it("shows an unconfirmed relationship to both of its endpoints", () => {
    expect(idsFor("ann").relationships).toContain("r-ann-cat");
    expect(idsFor("cat").relationships).toContain("r-ann-cat");
  });

  it("shows a placeholder only to members connected to it", () => {
    expect(idsFor("ben").people).toContain("ghost");
    expect(idsFor("ben").relationships).toContain("r-ben-ghost");
    for (const viewer of ["ann", "cat"]) {
      expect(idsFor(viewer).people).not.toContain("ghost");
      expect(idsFor(viewer).relationships).not.toContain("r-ben-ghost");
    }
  });

  it("never returns a relationship whose endpoint is hidden", () => {
    // A confirmed flag on a placeholder's relationship must not expose it.
    const graph = visibleGraph("ann", people, [tie("ben", "ghost", { confirmed: true })]);
    expect(graph.relationships).toEqual([]);
  });

  it("always shows claimed people, even without relationships", () => {
    expect(idsFor("cat").people).toEqual(["ann", "ben", "cat"]);
  });
});

describe("placeholderSteward", () => {
  it("is the member who created the placeholder", () => {
    const ties = [tie("ann", "ghost"), tie("ben", "ghost")];
    expect(placeholderSteward("ghost", "ben", ties)).toBe("ben");
  });

  it("is never a member who merely connected to it later", () => {
    const ties = [tie("ann", "ghost"), tie("ben", "ghost")];
    expect(placeholderSteward("ghost", "ann", ties)).not.toBe("ben");
  });

  it("passes to the oldest remaining connection when the creator is gone", () => {
    const ties = [tie("ben", "ghost"), tie("cat", "ghost")];
    expect(placeholderSteward("ghost", "ann", ties)).toBe("ben");
    expect(placeholderSteward("ghost", null, ties)).toBe("ben");
  });

  it("is nobody when the placeholder has no connections", () => {
    expect(placeholderSteward("ghost", "ann", [tie("ann", "ben")])).toBeNull();
  });
});
