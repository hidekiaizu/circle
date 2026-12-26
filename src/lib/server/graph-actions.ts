/**
 * Every read and write of the shared graph, on behalf of one signed-in member.
 *
 * The functions take the database client as an argument so a route handler can
 * run them inside a transaction and tests can supply a stand-in.
 *
 * Authority rules enforced here:
 * - A member writes only their own profile and their own perspective.
 * - A relationship becomes mutual only when its second participant
 *   acknowledges it; nothing one person does can confirm it for the other.
 * - A third-party observation never creates or changes a relationship.
 */
import { randomBytes } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { tokenHash, verifyPassword } from "../credentials";
import { normalizeClubs } from "../store-core";
import { isCategory, isRelationshipKind, type GraphData } from "../types";
import { placeholderSteward, relationshipForViewer, visibleGraph } from "../visibility";

export type GraphDb = Prisma.TransactionClient;

export type ActionResult = { ok: true } | { ok: false; status: number; error: string };

const done: ActionResult = { ok: true };
const deny: ActionResult = { ok: false, status: 403, error: "Not authorized." };
const bad: ActionResult = { ok: false, status: 400, error: "Invalid graph change." };
const badProfile: ActionResult = { ok: false, status: 400, error: "Use at most 120 characters for each field and club, and at most 30 clubs." };
const missing: ActionResult = { ok: false, status: 404, error: "Not found." };

/** Third-party observations stay off until consent and visibility rules for showing them exist. */
export function observationsEnabled(): boolean {
  return process.env.CIRCLE_ENABLE_OBSERVATIONS === "1";
}

function textId(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
}
function validName(value: unknown): value is string {
  return typeof value === "string" && !!value.trim() && value.trim().length <= 120;
}
function validCloseness(value: unknown): value is number {
  return typeof value === "number" && isCategory(value);
}
/** Lowercase kind names from the client, as database enum values; null when invalid. */
function parseKinds(value: unknown): ("FAMILY" | "PARTNER")[] | null {
  if (!Array.isArray(value) || value.length > 8 || !value.every(isRelationshipKind)) return null;
  return [...new Set(value)].map((kind) => kind.toUpperCase() as "FAMILY" | "PARTNER");
}
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** The part of the graph `viewer` may see, with only their own private data attached. */
export async function loadGraph(db: GraphDb, viewer: string): Promise<GraphData> {
  const [allPeople, allRelationships] = await Promise.all([
    db.person.findMany({ orderBy: { createdAt: "asc" }, include: { account: { select: { id: true } } } }),
    db.relationship.findMany({ orderBy: { createdAt: "asc" }, include: { perspectives: true } }),
  ]);
  // Unconfirmed relationships and placeholders are only sent to the members involved.
  const { people, relationships } = visibleGraph(
    viewer,
    allPeople.map((person) => ({ ...person, hasAccount: person.account !== null })),
    allRelationships,
  );
  return {
    people: people.map((person) => ({
      id: person.id,
      name: person.name,
      createdAt: person.createdAt.toISOString(),
      claimed: person.claimed,
      claimToken: "",
      ...(!person.hasAccount &&
      placeholderSteward(person.id, person.createdByPersonId, allRelationships) === viewer
        ? { canInvite: true }
        : {}),
      ...(person.id === viewer && person.createdByPersonId ? { invitedByPersonId: person.createdByPersonId } : {}),
      attributes: {
        major: person.major ?? "",
        year: person.year ?? "",
        residence: person.residence ?? "",
        hometown: person.hometown ?? "",
        // Rows saved before clubs were normalized on write can hold blanks.
        clubs: normalizeClubs(person.clubs),
      },
    })),
    relationships: relationships.map((relationship) => relationshipForViewer(viewer, relationship)),
  };
}

/** Create a relationship reported by `viewer`, with their acknowledgment and private closeness. */
async function reportRelationship(
  db: GraphDb,
  viewer: string,
  relationship: { id: string; personAId: string; personBId: string },
  closeness: number | null,
  kinds: ("FAMILY" | "PARTNER")[],
): Promise<void> {
  await db.relationship.create({
    data: {
      id: relationship.id,
      personAId: relationship.personAId,
      personBId: relationship.personBId,
      proposedByPersonId: viewer,
      confirmed: false,
    },
  });
  await db.relationshipPerspective.create({
    data: { relationshipId: relationship.id, personId: viewer, closeness, kinds },
  });
}

async function hasRelationships(db: GraphDb, personId: string): Promise<boolean> {
  const ties = await db.relationship.findMany({
    where: { OR: [{ personAId: personId }, { personBId: personId }] },
  });
  return ties.length > 0;
}

/** Drop a placeholder nobody is connected to any more; it could never be invited. */
async function removeIfOrphanedPlaceholder(db: GraphDb, personId: string): Promise<void> {
  const person = await db.person.findUnique({
    where: { id: personId },
    include: { account: { select: { id: true } } },
  });
  if (!person || person.account || (await hasRelationships(db, personId))) return;
  await db.person.delete({ where: { id: personId } });
}

export async function applyGraphAction(db: GraphDb, viewer: string, body: unknown): Promise<ActionResult> {
  if (!isObject(body)) return bad;

  switch (body.action) {
    case "addConnectedPerson": {
      const person = body.person;
      const relationship = body.relationship;
      if (
        !isObject(person) || !isObject(relationship) ||
        !textId(person.id) || !validName(person.name) || !textId(relationship.id) ||
        (relationship.closeness != null && !validCloseness(relationship.closeness)) ||
        !((relationship.personAId === viewer && relationship.personBId === person.id) ||
          (relationship.personBId === viewer && relationship.personAId === person.id))
      ) return bad;
      const kinds = parseKinds(relationship.kinds === undefined ? [] : relationship.kinds);
      if (!kinds) return bad;
      await db.person.create({
        data: {
          id: person.id,
          name: person.name.trim(),
          claimed: false,
          claimToken: tokenHash(randomBytes(32).toString("hex")),
          createdByPersonId: viewer,
        },
      });
      await reportRelationship(
        db,
        viewer,
        { id: relationship.id, personAId: relationship.personAId as string, personBId: relationship.personBId as string },
        relationship.closeness ?? null,
        kinds,
      );
      return done;
    }

    case "updatePerson": {
      const patch = body.patch;
      if (body.id !== viewer || !isObject(patch)) return deny;
      if (patch.name !== undefined && !validName(patch.name)) return badProfile;
      const fields = ["major", "year", "residence", "hometown"] as const;
      const text: Partial<Record<(typeof fields)[number], string | null>> = {};
      for (const field of fields) {
        const value = patch[field];
        if (value === undefined) continue;
        if (typeof value !== "string" || value.length > 120) return badProfile;
        text[field] = value.trim() || null;
      }
      let clubs: string[] | undefined;
      if (patch.clubs !== undefined) {
        if (!Array.isArray(patch.clubs) || patch.clubs.some((club: unknown) => typeof club !== "string")) return badProfile;
        clubs = normalizeClubs(patch.clubs as string[]);
        if (clubs.length > 30 || clubs.some((club) => club.length > 120)) return badProfile;
      }
      await db.person.update({
        where: { id: viewer },
        data: {
          ...(patch.name !== undefined ? { name: (patch.name as string).trim() } : {}),
          ...text,
          ...(clubs !== undefined ? { clubs } : {}),
        },
      });
      return done;
    }

    case "deletePerson": {
      // Permanent and far-reaching, so it needs the password again, not just a session.
      if (body.id !== viewer) return deny;
      const account = await db.account.findUnique({ where: { personId: viewer } });
      if (
        !account || typeof body.password !== "string" || body.password.length > 128 ||
        !(await verifyPassword(body.password, account.passwordHash))
      ) return { ok: false, status: 422, error: "That password is not correct." };
      const created = await db.person.findMany({ where: { createdByPersonId: viewer } });
      await db.person.delete({ where: { id: viewer } });
      // Placeholders only this member was connected to would otherwise linger unreachable.
      for (const placeholder of created) await removeIfOrphanedPlaceholder(db, placeholder.id);
      return done;
    }

    case "insertRelationship": {
      const relationship = body.relationship;
      if (
        !isObject(relationship) ||
        !textId(relationship.id) || !textId(relationship.personAId) || !textId(relationship.personBId) ||
        relationship.personAId === relationship.personBId || (relationship.closeness != null && !validCloseness(relationship.closeness)) ||
        (relationship.personAId !== viewer && relationship.personBId !== viewer)
      ) return bad;
      // A placeholder belongs to the member who added it; others cannot attach themselves to it.
      const otherId = relationship.personAId === viewer ? relationship.personBId : relationship.personAId;
      const other = await db.person.findUnique({
        where: { id: otherId },
        include: { account: { select: { id: true } } },
      });
      if (!other?.account) return deny;
      const kinds = parseKinds(relationship.kinds === undefined ? [] : relationship.kinds);
      if (!kinds) return bad;
      await reportRelationship(
        db,
        viewer,
        { id: relationship.id, personAId: relationship.personAId, personBId: relationship.personBId },
        relationship.closeness ?? null,
        kinds,
      );
      return done;
    }

    case "updateRelationship": {
      const patch = body.patch;
      if (!textId(body.id) || !isObject(patch)) return bad;
      const relationship = await db.relationship.findUnique({
        where: { id: body.id },
        include: { perspectives: true },
      });
      if (!relationship || (relationship.personAId !== viewer && relationship.personBId !== viewer)) return deny;

      // `closeness: null` clears the viewer's rating; undefined leaves it alone.
      if (patch.closeness !== undefined && patch.closeness !== null && !validCloseness(patch.closeness)) return bad;
      const kinds = patch.kinds === undefined ? undefined : parseKinds(patch.kinds);
      if (kinds === null) return bad;
      const changes = {
        ...(patch.closeness !== undefined ? { closeness: patch.closeness as number | null } : {}),
        ...(kinds !== undefined ? { kinds } : {}),
      };

      const own = relationship.perspectives.find((perspective) => perspective.personId === viewer);
      if (patch.confirmed !== undefined) {
        // Acknowledging: only the participant who has not yet done so, and only for themselves.
        if (patch.confirmed !== true || own || relationship.confirmed) return deny;
        await db.relationshipPerspective.create({
          data: { relationshipId: relationship.id, personId: viewer, ...changes },
        });
        await db.relationship.update({
          where: { id: relationship.id },
          data: { confirmed: true, confirmedAt: new Date() },
        });
        return done;
      }
      // Rating a relationship is a statement about it, so it requires having acknowledged it.
      if (!own) return deny;
      await db.relationshipPerspective.update({
        where: { relationshipId_personId: { relationshipId: relationship.id, personId: viewer } },
        data: changes,
      });
      return done;
    }

    case "deleteRelationship": {
      if (!textId(body.id)) return bad;
      const relationship = await db.relationship.findUnique({ where: { id: body.id } });
      if (!relationship || (relationship.personAId !== viewer && relationship.personBId !== viewer)) return deny;
      const otherId = relationship.personAId === viewer ? relationship.personBId : relationship.personAId;
      if (body.pendingOnly === true && relationship.confirmed) {
        return { ok: false, status: 409, error: "This request has already been acknowledged." };
      }
      await db.relationship.delete({ where: { id: relationship.id, ...(body.pendingOnly === true ? { confirmed: false } : {}) } });
      await removeIfOrphanedPlaceholder(db, otherId);
      return done;
    }

    case "observeRelationship": {
      if (!observationsEnabled()) return missing;
      const { personAId, personBId } = body;
      if (!textId(personAId) || !textId(personBId) || personAId === personBId) return bad;
      if (personAId === viewer || personBId === viewer) return bad;
      // Only about members; a placeholder is private to whoever added it.
      const subjects = await db.person.findMany({
        where: { id: { in: [personAId, personBId] } },
        include: { account: { select: { id: true } } },
      });
      if (subjects.length !== 2 || subjects.some((subject) => !subject.account)) return missing;
      const [subjectAId, subjectBId] = [personAId, personBId].sort();
      const pair = { observerPersonId: viewer, subjectAId, subjectBId };
      const existing = await db.relationshipObservation.findFirst({ where: pair });
      if (existing) {
        await db.relationshipObservation.update({ where: { id: existing.id }, data: { retractedAt: null } });
      } else {
        await db.relationshipObservation.create({ data: pair });
      }
      return done;
    }

    case "retractObservation": {
      if (!observationsEnabled()) return missing;
      const { personAId, personBId } = body;
      if (!textId(personAId) || !textId(personBId)) return bad;
      const [subjectAId, subjectBId] = [personAId, personBId].sort();
      const existing = await db.relationshipObservation.findFirst({
        where: { observerPersonId: viewer, subjectAId, subjectBId },
      });
      if (!existing) return missing;
      await db.relationshipObservation.update({ where: { id: existing.id }, data: { retractedAt: new Date() } });
      return done;
    }

    default:
      return bad;
  }
}
