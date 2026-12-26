/**
 * An in-memory stand-in for the Prisma client, for tests that call the real
 * route handlers. It implements only the calls the server makes, and enforces
 * the same integrity rules as the database (unique pairs, the participant
 * trigger on perspectives, cascading deletes, transaction rollback).
 */
import { hashPassword } from "@/lib/credentials";

type Row = Record<string, unknown>;

interface Tables {
  people: Row[];
  accounts: Row[];
  relationships: Row[];
  perspectives: Row[];
  observations: Row[];
}

const empty = (): Tables => ({ people: [], accounts: [], relationships: [], perspectives: [], observations: [] });
let tables = empty();
let clock = 0;
/** Strictly increasing timestamps, so creation order is deterministic. */
const tick = () => new Date(Date.UTC(2026, 0, 1, 0, 0, (clock += 1)));

/** The signed-in person for the mocked session; null means signed out. */
export const session = { viewer: null as string | null };

function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, condition]) => {
    if (key === "OR") return (condition as Row[]).some((option) => matches(row, option));
    if (condition !== null && typeof condition === "object" && !(condition instanceof Date)) {
      const nested = condition as Row;
      if ("in" in nested) return (nested.in as unknown[]).includes(row[key]);
      // A compound unique key such as relationshipId_personId: { ... }.
      return matches(row, nested);
    }
    return row[key] === condition;
  });
}

const withAccount = (person: Row) => ({
  ...person,
  account: tables.accounts.find((account) => account.personId === person.id) ?? null,
});
const withPerspectives = (relationship: Row) => ({
  ...relationship,
  perspectives: tables.perspectives.filter((row) => row.relationshipId === relationship.id),
});

function removeRelationships(predicate: (row: Row) => boolean): void {
  const removed = new Set(tables.relationships.filter(predicate).map((row) => row.id));
  tables.relationships = tables.relationships.filter((row) => !removed.has(row.id));
  tables.perspectives = tables.perspectives.filter((row) => !removed.has(row.relationshipId));
}

function table(name: keyof Tables, decorate: (row: Row) => Row = (row) => row) {
  return {
    findMany: async (args?: { where?: Row }) =>
      tables[name].filter((row) => matches(row, args?.where)).map(decorate),
    findFirst: async (args?: { where?: Row }) => {
      const row = tables[name].find((candidate) => matches(candidate, args?.where));
      return row ? decorate(row) : null;
    },
    findUnique: async (args: { where: Row }) => {
      const row = tables[name].find((candidate) => matches(candidate, args.where));
      return row ? decorate(row) : null;
    },
    update: async (args: { where: Row; data: Row }) => {
      const row = tables[name].find((candidate) => matches(candidate, args.where));
      if (!row) throw new Error(`No ${name} row to update`);
      Object.assign(row, args.data, "updatedAt" in row ? { updatedAt: tick() } : {});
      return decorate(row);
    },
  };
}

const models = {
  person: {
    ...table("people", withAccount),
    create: async ({ data }: { data: Row }) => {
      if (tables.people.some((row) => row.id === data.id)) throw new Error("Duplicate person");
      tables.people.push({
        claimed: false, claimTokenExpiresAt: null, createdByPersonId: null,
        major: null, year: null, residence: null, hometown: null, clubs: [],
        createdAt: tick(), ...data,
      });
    },
    delete: async ({ where }: { where: { id: string } }) => {
      const { id } = where;
      tables.people = tables.people.filter((row) => row.id !== id);
      tables.accounts = tables.accounts.filter((row) => row.personId !== id);
      removeRelationships((row) => row.personAId === id || row.personBId === id);
      tables.observations = tables.observations.filter(
        (row) => row.observerPersonId !== id && row.subjectAId !== id && row.subjectBId !== id,
      );
      for (const row of tables.people) if (row.createdByPersonId === id) row.createdByPersonId = null;
    },
  },
  account: table("accounts"),
  relationship: {
    ...table("relationships", withPerspectives),
    create: async ({ data }: { data: Row }) => {
      const duplicate = tables.relationships.some(
        (row) =>
          row.id === data.id ||
          (row.personAId === data.personAId && row.personBId === data.personBId) ||
          (row.personAId === data.personBId && row.personBId === data.personAId),
      );
      if (duplicate) throw new Error("Duplicate relationship");
      tables.relationships.push({
        confirmed: false, confirmedAt: null, legacyCategory: null,
        createdAt: tick(), updatedAt: tick(), ...data,
      });
    },
    delete: async ({ where }: { where: { id: string } }) => removeRelationships((row) => row.id === where.id),
  },
  relationshipPerspective: {
    ...table("perspectives"),
    create: async ({ data }: { data: Row }) => {
      const relationship = tables.relationships.find((row) => row.id === data.relationshipId);
      // Mirrors the database trigger: only a participant can hold a perspective.
      if (!relationship || (relationship.personAId !== data.personId && relationship.personBId !== data.personId)) {
        throw new Error("A perspective must belong to a participant of the relationship");
      }
      if (tables.perspectives.some((row) => row.relationshipId === data.relationshipId && row.personId === data.personId)) {
        throw new Error("Duplicate perspective");
      }
      tables.perspectives.push({ closeness: null, kinds: [], createdAt: tick(), updatedAt: tick(), ...data });
    },
  },
  relationshipObservation: {
    ...table("observations"),
    create: async ({ data }: { data: Row }) => {
      tables.observations.push({ id: `observation-${tables.observations.length + 1}`, createdAt: tick(), retractedAt: null, ...data });
    },
  },
};

export const fakeDb = {
  ...models,
  /** Runs the callback against the same tables and restores them if it throws. */
  $transaction: async <T>(run: (tx: typeof models) => Promise<T>): Promise<T> => {
    const snapshot = structuredClone(tables);
    try {
      return await run(models);
    } catch (error) {
      tables = snapshot;
      throw error;
    }
  },
};

export function resetFakeDb(): void {
  tables = empty();
  clock = 0;
  session.viewer = null;
}

/** Direct read access for assertions about what is stored. */
export function stored(): Readonly<Tables> {
  return tables;
}

export const TEST_PASSWORD = "correct horse battery";
let passwordHash: Promise<string> | null = null;

/** A claimed member with an account, added to Circle by `invitedBy` if given. */
export async function seedMember(id: string, invitedBy: string | null = null): Promise<void> {
  passwordHash ??= hashPassword(TEST_PASSWORD);
  tables.people.push({
    id, name: id, claimed: true, claimToken: `initial-${id}`, claimTokenExpiresAt: null,
    createdByPersonId: invitedBy, major: null, year: null, residence: null, hometown: null, clubs: [],
    createdAt: tick(),
  });
  tables.accounts.push({ id: `account-${id}`, personId: id, username: id, passwordHash: await passwordHash });
}

/** An unclaimed person added by `createdBy`, without any relationship yet. */
export function seedPlaceholder(id: string, createdBy: string | null): void {
  tables.people.push({
    id, name: id, claimed: false, claimToken: `initial-${id}`, claimTokenExpiresAt: null,
    createdByPersonId: createdBy, major: null, year: null, residence: null, hometown: null, clubs: [],
    createdAt: tick(),
  });
}

/**
 * A relationship reported by `a`. `closeness` gives each participant's private
 * rating; a participant listed there has acknowledged the relationship, and it
 * is confirmed when both have.
 */
export function seedTie(
  a: string,
  b: string,
  options: { closeness?: Record<string, number | null>; legacy?: number } = {},
): string {
  const id = `r-${a}-${b}`;
  const closeness = { [a]: null, ...options.closeness };
  const confirmed = b in closeness;
  tables.relationships.push({
    id, personAId: a, personBId: b, proposedByPersonId: a, confirmed,
    confirmedAt: confirmed ? tick() : null, legacyCategory: options.legacy ?? null,
    createdAt: tick(), updatedAt: tick(),
  });
  for (const [personId, value] of Object.entries(closeness)) {
    tables.perspectives.push({ relationshipId: id, personId, closeness: value, kinds: [], createdAt: tick(), updatedAt: tick() });
  }
  return id;
}

export function post(body: unknown): Request {
  return new Request("http://circle.test/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
