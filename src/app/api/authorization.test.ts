import { beforeEach, describe, expect, it, vi } from "vitest";
import { post, resetFakeDb, seedMember, seedPlaceholder, seedTie, session, stored } from "@/test/fake-db";

/**
 * Regression tests for the Phase 0 authorization fixes, run against the real
 * route handlers with an in-memory stand-in for the database:
 *  1. unconfirmed relationships (and placeholders) were sent to every member;
 *  2. any member connected to a placeholder could replace its invitation.
 */

vi.mock("@/lib/server/auth", async () => {
  const { session } = await import("@/test/fake-db");
  return { currentPersonId: async () => session.viewer, sameOrigin: () => true };
});
vi.mock("@/lib/server/db", async () => ({ db: (await import("@/test/fake-db")).fakeDb }));

import { GET as getGraph, POST as postGraph } from "./graph/route";
import { POST as postInvite } from "./invite/route";

async function graphFor(viewer: string) {
  session.viewer = viewer;
  const body = (await (await getGraph()).json()) as {
    people: { id: string; canInvite?: boolean }[];
    relationships: { id: string }[];
  };
  return {
    people: body.people.map((entry) => entry.id),
    invitable: body.people.filter((entry) => entry.canInvite).map((entry) => entry.id),
    relationships: body.relationships.map((entry) => entry.id),
  };
}

beforeEach(async () => {
  resetFakeDb();
  for (const id of ["ann", "ben", "cat"]) await seedMember(id);
  // ann created the placeholder "ghost"; ben attached himself to it later
  // (possible before the fix, and still present in old data).
  seedPlaceholder("ghost", "ann");
  seedTie("ann", "ben", { closeness: { ann: 4, ben: 2 } });
  seedTie("ann", "cat", { closeness: { ann: 3 } });
  seedTie("ann", "ghost", { closeness: { ann: 3 } });
  seedTie("ben", "ghost", { closeness: { ben: 3 } });
});

describe("GET /api/graph", () => {
  it("rejects a request without a session", async () => {
    session.viewer = null;
    expect((await getGraph()).status).toBe(403);
  });

  it("does not send an unconfirmed relationship to a member outside it", async () => {
    const graph = await graphFor("ben");
    expect(graph.relationships).toContain("r-ann-ben");
    expect(graph.relationships).not.toContain("r-ann-cat");
    expect(graph.relationships).not.toContain("r-ann-ghost");
  });

  it("sends an unconfirmed relationship to both of its participants", async () => {
    expect((await graphFor("ann")).relationships).toContain("r-ann-cat");
    expect((await graphFor("cat")).relationships).toContain("r-ann-cat");
  });

  it("does not send a placeholder to a member with no connection to it", async () => {
    const graph = await graphFor("cat");
    expect(graph.people).toEqual(["ann", "ben", "cat"]);
    expect(graph.relationships).toEqual(["r-ann-ben", "r-ann-cat"]);
  });

  it("marks a placeholder as invitable only for the member who created it", async () => {
    expect((await graphFor("ann")).invitable).toEqual(["ghost"]);
    expect((await graphFor("ben")).invitable).toEqual([]);
  });
});

describe("who invited a member", () => {
  it("is sent only to that member", async () => {
    await seedMember("dan", "ann");
    const inviterSeenBy = async (viewer: string) => {
      session.viewer = viewer;
      const body = (await (await getGraph()).json()) as { people: { id: string; invitedByPersonId?: string }[] };
      return body.people.find((entry) => entry.id === "dan")?.invitedByPersonId;
    };
    expect(await inviterSeenBy("dan")).toBe("ann");
    expect(await inviterSeenBy("ann")).toBeUndefined();
    expect(await inviterSeenBy("ben")).toBeUndefined();
  });
});

describe("POST /api/invite", () => {
  const ghost = () => stored().people.find((entry) => entry.id === "ghost")!;

  it("lets the member who created a placeholder issue its invitation", async () => {
    session.viewer = "ann";
    const response = await postInvite(post({ personId: "ghost" }));
    expect(response.status).toBe(200);
    expect(((await response.json()) as { url: string }).url).toMatch(/\/claim\/[a-f0-9]{64}$/);
    expect(ghost().claimToken).not.toBe("initial-ghost");
    expect(ghost().claimTokenExpiresAt).not.toBeNull();
  });

  it("does not let another connected member replace that invitation", async () => {
    session.viewer = "ann";
    await postInvite(post({ personId: "ghost" }));
    const issued = ghost().claimToken;

    session.viewer = "ben";
    const response = await postInvite(post({ personId: "ghost" }));
    expect(response.status).toBe(404);
    expect(ghost().claimToken).toBe(issued);
  });

  it("does not let an unconnected member issue an invitation", async () => {
    session.viewer = "cat";
    expect((await postInvite(post({ personId: "ghost" }))).status).toBe(404);
    expect(ghost().claimToken).toBe("initial-ghost");
  });

  it("refuses to issue an invitation for a claimed profile", async () => {
    session.viewer = "ann";
    expect((await postInvite(post({ personId: "ben" }))).status).toBe(404);
  });
});

describe("POST /api/graph placeholders", () => {
  it("does not let a member attach themselves to someone else's placeholder", async () => {
    session.viewer = "cat";
    const response = await postGraph(post({
      action: "insertRelationship",
      relationship: { id: "r-cat-ghost", personAId: "cat", personBId: "ghost", closeness: 3 },
    }));
    expect(response.status).toBe(403);
    expect(stored().relationships.some((row) => row.id === "r-cat-ghost")).toBe(false);
  });

  it("records the creator of a new placeholder so only they can invite it", async () => {
    session.viewer = "cat";
    const response = await postGraph(post({
      action: "addConnectedPerson",
      person: { id: "p-new", name: "New Person" },
      relationship: { id: "r-cat-new", personAId: "cat", personBId: "p-new", closeness: 3 },
    }));
    expect(response.status).toBe(200);
    expect(stored().people.find((entry) => entry.id === "p-new")?.createdByPersonId).toBe("cat");
    expect((await graphFor("cat")).invitable).toEqual(["p-new"]);
    expect((await graphFor("ann")).people).not.toContain("p-new");
  });

  it("removes a placeholder when its last connection is removed", async () => {
    session.viewer = "cat";
    await postGraph(post({
      action: "addConnectedPerson",
      person: { id: "p-new", name: "New Person" },
      relationship: { id: "r-cat-new", personAId: "cat", personBId: "p-new", closeness: 3 },
    }));
    expect((await postGraph(post({ action: "deleteRelationship", id: "r-cat-new" }))).status).toBe(200);
    expect(stored().people.some((entry) => entry.id === "p-new")).toBe(false);
  });
});
