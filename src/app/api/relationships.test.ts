import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  post, resetFakeDb, seedMember, seedPlaceholder, seedTie, session, stored, TEST_PASSWORD,
} from "@/test/fake-db";
import { toForceGraphData } from "@/lib/graph";
import { NEUTRAL_STRENGTH } from "@/lib/strength";
import type { GraphData, Relationship } from "@/lib/types";

/**
 * The relationship model, exercised through the real route handlers:
 * each participant holds their own private closeness, acknowledgment is
 * separate from closeness, and third parties learn neither.
 */

vi.mock("@/lib/server/auth", async () => {
  const { session } = await import("@/test/fake-db");
  return { currentPersonId: async () => session.viewer, sameOrigin: () => true };
});
vi.mock("@/lib/server/db", async () => ({ db: (await import("@/test/fake-db")).fakeDb }));

import { GET as getGraph, POST as postGraph } from "./graph/route";

async function act(viewer: string, body: unknown): Promise<number> {
  session.viewer = viewer;
  return (await postGraph(post(body))).status;
}
async function graphFor(viewer: string): Promise<GraphData> {
  session.viewer = viewer;
  return (await (await getGraph()).json()) as GraphData;
}
async function rawGraphFor(viewer: string): Promise<string> {
  session.viewer = viewer;
  return (await getGraph()).text();
}
async function tieFor(viewer: string, id: string): Promise<Relationship | undefined> {
  return (await graphFor(viewer)).relationships.find((relationship) => relationship.id === id);
}
/** What is stored for one participant, bypassing the API. */
function storedCloseness(relationshipId: string, personId: string): unknown {
  const row = stored().perspectives.find(
    (perspective) => perspective.relationshipId === relationshipId && perspective.personId === personId,
  );
  return row ? row.closeness : "none";
}
const report = (a: string, b: string, closeness: number) => ({
  action: "insertRelationship",
  relationship: { id: `r-${a}-${b}`, personAId: a, personBId: b, closeness },
});
const TIE = "r-alice-bob";

beforeEach(async () => {
  resetFakeDb();
  for (const id of ["alice", "bob", "carol"]) await seedMember(id);
});
afterEach(() => {
  delete process.env.CIRCLE_ENABLE_OBSERVATIONS;
});

describe("a participant's own closeness", () => {
  it("lets Alice report a relationship with her own closeness and edit it", async () => {
    expect(await act("alice", report("alice", "bob", 4))).toBe(200);
    expect((await tieFor("alice", TIE))?.mine).toEqual({ closeness: 4, kinds: [] });

    expect(await act("alice", { action: "updateRelationship", id: TIE, patch: { closeness: 5 } })).toBe(200);
    expect((await tieFor("alice", TIE))?.mine?.closeness).toBe(5);
  });

  it("lets Bob add and edit his own closeness independently", async () => {
    await act("alice", report("alice", "bob", 4));
    expect(await act("bob", { action: "updateRelationship", id: TIE, patch: { confirmed: true, closeness: 2 } })).toBe(200);
    expect((await tieFor("bob", TIE))?.mine?.closeness).toBe(2);

    expect(await act("bob", { action: "updateRelationship", id: TIE, patch: { closeness: 1 } })).toBe(200);
    expect((await tieFor("bob", TIE))?.mine?.closeness).toBe(1);
    expect(storedCloseness(TIE, "alice")).toBe(4);
  });

  it("gives Alice no way to change Bob's closeness", async () => {
    seedTie("alice", "bob", { closeness: { alice: 4, bob: 2 } });
    // Whatever she sends, an update only ever applies to her own perspective.
    await act("alice", {
      action: "updateRelationship", id: TIE, personId: "bob",
      patch: { closeness: 5, personId: "bob", perspectives: [{ personId: "bob", closeness: 5 }] },
    });
    expect(storedCloseness(TIE, "bob")).toBe(2);
    expect(storedCloseness(TIE, "alice")).toBe(5);
  });

  it("gives Bob no way to change Alice's closeness", async () => {
    seedTie("alice", "bob", { closeness: { alice: 4, bob: 2 } });
    await act("bob", { action: "updateRelationship", id: TIE, personId: "alice", patch: { closeness: 1 } });
    expect(storedCloseness(TIE, "alice")).toBe(4);
    expect(storedCloseness(TIE, "bob")).toBe(1);
  });

  it("lets a participant clear their closeness without affecting the other's", async () => {
    seedTie("alice", "bob", { closeness: { alice: 4, bob: 2 } });
    expect(await act("alice", { action: "updateRelationship", id: TIE, patch: { closeness: null } })).toBe(200);
    expect(storedCloseness(TIE, "alice")).toBeNull();
    expect(storedCloseness(TIE, "bob")).toBe(2);
    expect((await tieFor("alice", TIE))?.confirmed).toBe(true);
  });

  it("does not show either participant the other's closeness", async () => {
    seedTie("alice", "bob", { closeness: { alice: 5, bob: 1 } });
    const alice = await tieFor("alice", TIE);
    const bob = await tieFor("bob", TIE);
    expect(alice?.mine?.closeness).toBe(5);
    expect(bob?.mine?.closeness).toBe(1);
    expect(JSON.stringify(alice)).not.toContain('"closeness":1');
    expect(JSON.stringify(bob)).not.toContain('"closeness":5');
  });

  it("rejects closeness outside the scale", async () => {
    seedTie("alice", "bob", { closeness: { alice: 4 } });
    for (const closeness of [0, 6, 2.5, "3"]) {
      expect(await act("alice", { action: "updateRelationship", id: TIE, patch: { closeness } })).toBe(400);
    }
    expect(storedCloseness(TIE, "alice")).toBe(4);
  });

  it("stores relationship kinds privately alongside closeness", async () => {
    seedTie("alice", "bob", { closeness: { alice: 2, bob: 5 } });
    expect(await act("alice", { action: "updateRelationship", id: TIE, patch: { kinds: ["family"] } })).toBe(200);
    expect((await tieFor("alice", TIE))?.mine).toEqual({ closeness: 2, kinds: ["family"] });
    expect((await tieFor("bob", TIE))?.mine).toEqual({ closeness: 5, kinds: [] });
    expect(await rawGraphFor("carol")).not.toContain("family");
    expect(await act("alice", { action: "updateRelationship", id: TIE, patch: { kinds: ["nemesis"] } })).toBe(400);
  });
});

describe("mutual acknowledgment", () => {
  it("keeps a one-sided report unconfirmed", async () => {
    await act("alice", report("alice", "bob", 5));
    expect((await tieFor("alice", TIE))?.confirmed).toBe(false);
    expect((await tieFor("bob", TIE))?.confirmed).toBe(false);
    expect(storedCloseness(TIE, "bob")).toBe("none");
  });

  it("does not let the reporter confirm on the other person's behalf", async () => {
    await act("alice", report("alice", "bob", 5));
    expect(await act("alice", { action: "updateRelationship", id: TIE, patch: { confirmed: true } })).toBe(403);
    expect((await tieFor("bob", TIE))?.confirmed).toBe(false);
  });

  it("does not turn the reporter's closeness changes into a confirmation", async () => {
    await act("alice", report("alice", "bob", 5));
    await act("alice", { action: "updateRelationship", id: TIE, patch: { closeness: 3 } });
    expect((await tieFor("alice", TIE))?.confirmed).toBe(false);
  });

  it("requires acknowledging a relationship before rating it", async () => {
    await act("alice", report("alice", "bob", 5));
    expect(await act("bob", { action: "updateRelationship", id: TIE, patch: { closeness: 2 } })).toBe(403);
    expect(storedCloseness(TIE, "bob")).toBe("none");
  });

  it("is distinct from closeness: both can acknowledge and disagree on closeness", async () => {
    await act("alice", report("alice", "bob", 5));
    expect(await act("bob", { action: "updateRelationship", id: TIE, patch: { confirmed: true, closeness: 2 } })).toBe(200);
    expect((await tieFor("alice", TIE))).toMatchObject({ confirmed: true, mine: { closeness: 5 } });
    expect((await tieFor("bob", TIE))).toMatchObject({ confirmed: true, mine: { closeness: 2 } });
  });

  it("lets the other person acknowledge without giving any closeness", async () => {
    await act("alice", report("alice", "bob", 5));
    expect(await act("bob", { action: "updateRelationship", id: TIE, patch: { confirmed: true } })).toBe(200);
    expect((await tieFor("bob", TIE))).toMatchObject({ confirmed: true, mine: { closeness: null } });
    expect(storedCloseness(TIE, "alice")).toBe(5);
  });

  it("cannot be acknowledged twice or un-acknowledged through an update", async () => {
    seedTie("alice", "bob", { closeness: { alice: 5, bob: 2 } });
    expect(await act("bob", { action: "updateRelationship", id: TIE, patch: { confirmed: true } })).toBe(403);
    expect(await act("bob", { action: "updateRelationship", id: TIE, patch: { confirmed: false } })).toBe(403);
    expect((await tieFor("alice", TIE))?.confirmed).toBe(true);
  });

  it("tells only the two participants who reported it", async () => {
    seedTie("alice", "bob", { closeness: { alice: 5, bob: 2 } });
    expect((await tieFor("bob", TIE))?.proposedByPersonId).toBe("alice");
    expect((await tieFor("carol", TIE))?.proposedByPersonId).toBeNull();
  });
});

describe("third parties", () => {
  it("receive a confirmed relationship with no closeness of any kind", async () => {
    seedTie("alice", "bob", { closeness: { alice: 5, bob: 1 }, legacy: 4 });
    expect(await tieFor("carol", TIE)).toEqual({
      id: TIE, personAId: "alice", personBId: "bob", createdAt: expect.any(String),
      confirmed: true, proposedByPersonId: null,
    });
    const raw = await rawGraphFor("carol");
    for (const leak of ["closeness", "mine", "legacy", "kinds", "perspective", "category"]) {
      expect(raw).not.toContain(leak);
    }
  });

  it("receive exactly the same bytes whatever the participants' closeness is", async () => {
    seedTie("alice", "bob", { closeness: { alice: 1, bob: 1 } });
    const before = await rawGraphFor("carol");
    await act("alice", { action: "updateRelationship", id: TIE, patch: { closeness: 5 } });
    await act("bob", { action: "updateRelationship", id: TIE, patch: { closeness: null } });
    expect(await rawGraphFor("carol")).toBe(before);
  });

  it("cannot see, rate, acknowledge, or remove a relationship they are not part of", async () => {
    await act("alice", report("alice", "bob", 5));
    expect(await tieFor("carol", TIE)).toBeUndefined();
    for (const patch of [{ closeness: 3 }, { confirmed: true }, { kinds: ["partner"] }]) {
      expect(await act("carol", { action: "updateRelationship", id: TIE, patch })).toBe(403);
    }
    expect(await act("carol", { action: "deleteRelationship", id: TIE })).toBe(403);
    expect(stored().relationships).toHaveLength(1);
    expect(stored().perspectives).toHaveLength(1);
  });

  it("cannot report a relationship between two other people", async () => {
    expect(await act("carol", report("alice", "bob", 3))).toBe(400);
    expect(stored().relationships).toHaveLength(0);
  });

  it("get the same answer for a hidden relationship as for one that does not exist", async () => {
    await act("alice", report("alice", "bob", 5));
    const hidden = await act("carol", { action: "updateRelationship", id: TIE, patch: { closeness: 3 } });
    const absent = await act("carol", { action: "updateRelationship", id: "r-nobody", patch: { closeness: 3 } });
    expect(hidden).toBe(absent);
  });
});

describe("graph rendering data", () => {
  it("draws other people's relationships identically, with no trace of their closeness", async () => {
    await seedMember("dave");
    seedTie("alice", "bob", { closeness: { alice: 5, bob: 5 } });
    seedTie("alice", "dave", { closeness: { alice: 1, dave: 1 } });
    const { links } = toForceGraphData(await graphFor("carol"));
    expect(links).toHaveLength(2);
    expect(links.map((link) => link.strength)).toEqual([NEUTRAL_STRENGTH, NEUTRAL_STRENGTH]);
    for (const link of links) {
      expect(Object.keys(link).sort()).toEqual(["confirmed", "id", "source", "strength", "target"]);
    }
  });

  it("draws a participant's own relationship from their own closeness only", async () => {
    seedTie("alice", "bob", { closeness: { alice: 5, bob: 1 } });
    expect(toForceGraphData(await graphFor("alice")).links[0].strength).toBe(1);
    expect(toForceGraphData(await graphFor("bob")).links[0].strength).toBe(0);
  });
});

describe("the legacy shared value", () => {
  it("is offered as a hint only to participants who have not set their own closeness", async () => {
    seedTie("alice", "bob", { closeness: { alice: null, bob: 3 }, legacy: 4 });
    expect((await tieFor("alice", TIE))?.legacyCloseness).toBe(4);
    expect((await tieFor("bob", TIE))?.legacyCloseness).toBeUndefined();
    expect((await tieFor("carol", TIE))?.legacyCloseness).toBeUndefined();
  });

  it("is never treated as anyone's closeness", async () => {
    seedTie("alice", "bob", { closeness: { alice: null, bob: null }, legacy: 4 });
    expect((await tieFor("alice", TIE))?.mine?.closeness).toBeNull();
    expect(toForceGraphData(await graphFor("alice")).links[0].strength).toBe(NEUTRAL_STRENGTH);
  });
});

describe("third-party observations", () => {
  const observe = { action: "observeRelationship", personAId: "bob", personBId: "alice" };

  it("are disabled by default", async () => {
    expect(await act("carol", observe)).toBe(404);
    expect(stored().observations).toHaveLength(0);
  });

  describe("when enabled", () => {
    beforeEach(() => {
      process.env.CIRCLE_ENABLE_OBSERVATIONS = "1";
    });

    it("record who observed which pair, and nothing else", async () => {
      expect(await act("carol", { ...observe, closeness: 5, kinds: ["partner"] })).toBe(200);
      expect(stored().observations).toEqual([
        expect.objectContaining({ observerPersonId: "carol", subjectAId: "alice", subjectBId: "bob", retractedAt: null }),
      ]);
      expect(Object.keys(stored().observations[0]).sort()).toEqual(
        ["createdAt", "id", "observerPersonId", "retractedAt", "subjectAId", "subjectBId"],
      );
    });

    it("never create a relationship or appear in anyone's graph", async () => {
      await act("carol", observe);
      expect(stored().relationships).toHaveLength(0);
      for (const viewer of ["alice", "bob", "carol"]) {
        expect((await graphFor(viewer)).relationships).toEqual([]);
        expect(await rawGraphFor(viewer)).not.toContain("observ");
      }
    });

    it("do not override, confirm, or alter first-person data", async () => {
      await act("alice", report("alice", "bob", 5));
      const before = structuredClone({ relationships: stored().relationships, perspectives: stored().perspectives });
      await act("carol", observe);
      expect({ relationships: stored().relationships, perspectives: stored().perspectives }).toEqual(before);
      expect((await tieFor("bob", TIE))?.confirmed).toBe(false);
      // The pending relationship stays hidden from the observer.
      expect(await tieFor("carol", TIE)).toBeUndefined();
    });

    it("can be retracted and restated by their author only", async () => {
      await act("carol", observe);
      await seedMember("dave");
      expect(await act("dave", { ...observe, action: "retractObservation" })).toBe(404);
      expect(stored().observations[0].retractedAt).toBeNull();

      expect(await act("carol", { ...observe, action: "retractObservation" })).toBe(200);
      expect(stored().observations[0].retractedAt).toBeInstanceOf(Date);
      expect(await act("carol", observe)).toBe(200);
      expect(stored().observations).toHaveLength(1);
      expect(stored().observations[0].retractedAt).toBeNull();
    });

    it("cannot be made by a participant about their own relationship", async () => {
      expect(await act("alice", observe)).toBe(400);
      expect(stored().observations).toHaveLength(0);
    });

    it("cannot be made about a placeholder", async () => {
      seedPlaceholder("ghost", "alice");
      expect(await act("carol", { ...observe, personAId: "ghost" })).toBe(404);
      expect(stored().observations).toHaveLength(0);
    });
  });
});

describe("removing and deleting", () => {
  it("lets either participant remove the relationship", async () => {
    seedTie("alice", "bob", { closeness: { alice: 5, bob: 2 } });
    expect(await act("bob", { action: "deleteRelationship", id: TIE })).toBe(200);
    expect(stored().relationships).toHaveLength(0);
    expect(stored().perspectives).toHaveLength(0);
  });

  it("requires the password to delete a profile", async () => {
    seedTie("alice", "bob", { closeness: { alice: 5, bob: 2 } });
    expect(await act("alice", { action: "deletePerson", id: "alice" })).toBe(422);
    expect(await act("alice", { action: "deletePerson", id: "alice", password: "wrong password!" })).toBe(422);
    expect(stored().people.some((person) => person.id === "alice")).toBe(true);
    expect(stored().relationships).toHaveLength(1);
  });

  it("does not let a member delete someone else's profile", async () => {
    expect(await act("alice", { action: "deletePerson", id: "bob", password: TEST_PASSWORD })).toBe(403);
    expect(stored().people.some((person) => person.id === "bob")).toBe(true);
  });

  it("deletes the profile and the placeholders only that member was connected to", async () => {
    seedPlaceholder("ghost", "alice");
    seedTie("alice", "ghost", { closeness: { alice: 3 } });
    seedPlaceholder("shared", "alice");
    seedTie("alice", "shared", { closeness: { alice: 3 } });
    seedTie("bob", "shared", { closeness: { bob: 3 } });

    expect(await act("alice", { action: "deletePerson", id: "alice", password: TEST_PASSWORD })).toBe(200);
    const remaining = stored().people.map((person) => person.id).sort();
    expect(remaining).toEqual(["bob", "carol", "shared"]);
    expect(stored().relationships.map((row) => row.id)).toEqual(["r-bob-shared"]);
  });

  it("leaves nothing behind when an action is refused part-way", async () => {
    // The person is created before the duplicate relationship id is rejected.
    seedTie("alice", "bob", { closeness: { alice: 5 } });
    const status = await act("alice", {
      action: "addConnectedPerson",
      person: { id: "p-new", name: "New" },
      relationship: { id: TIE, personAId: "alice", personBId: "p-new", closeness: 3 },
    });
    expect(status).toBe(409);
    expect(stored().people.some((person) => person.id === "p-new")).toBe(false);
  });
});

describe("direct acknowledgment without a rating", () => {
  it("records kinds and a null rating atomically on a new report", async () => {
    const relationship = { ...report("alice", "bob", 3).relationship, closeness: null, kinds: ["partner"] };
    expect(await act("alice", { action: "insertRelationship", relationship })).toBe(200);
    expect((await tieFor("alice", TIE))?.mine).toEqual({ closeness: null, kinds: ["partner"] });
    expect((await tieFor("bob", TIE))?.mine).toBeUndefined();
    expect(await rawGraphFor("bob")).not.toContain("partner");
    expect(await tieFor("carol", TIE)).toBeUndefined();
    expect(await act("bob", { action: "updateRelationship", id: TIE, patch: { confirmed: true } })).toBe(200);
    expect(await act("bob", { action: "deleteRelationship", id: TIE, pendingOnly: true })).toBe(409);
    expect((await tieFor("alice", TIE))?.confirmed).toBe(true);
  });

  it("rejects invalid kinds before creating a placeholder", async () => {
    const relationship = { ...report("alice", "new", 3).relationship, closeness: null, kinds: ["other"] };
    expect(await act("alice", { action: "addConnectedPerson", person: { id: "new", name: "New" }, relationship })).toBe(400);
    expect((await graphFor("alice")).people.some(p => p.id === "new")).toBe(false);
  });
});

describe("saving a profile", () => {
  const save = (patch: unknown) => act("alice", { action: "updatePerson", id: "alice", patch });
  const alice = () => stored().people.find((row) => row.id === "alice")!;

  it("trims fields and drops blank and repeated clubs", async () => {
    expect(await save({ major: " Design ", year: "  ", clubs: ["Chess", " Robotics", "chess", ""] })).toBe(200);
    expect(alice()).toMatchObject({ major: "Design", year: null, clubs: ["Chess", "Robotics"] });
    // What the form sends for an empty clubs field.
    expect(await save({ clubs: [""] })).toBe(200);
    expect(alice().clubs).toEqual([]);
  });

  it("does not send blank clubs saved before that rule", async () => {
    alice().clubs = [""];
    expect((await graphFor("bob")).people.find((entry) => entry.id === "alice")?.attributes?.clubs).toEqual([]);
  });

  it("rejects clubs that are not text, too long, or too many", async () => {
    expect(await save({ clubs: [1] })).toBe(400);
    expect(await save({ clubs: ["x".repeat(121)] })).toBe(400);
    expect(await save({ clubs: Array.from({ length: 31 }, (_, index) => `club ${index}`) })).toBe(400);
  });
});
