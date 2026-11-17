/**
 * Checks the relationship model against the real database.
 *
 * 1. Invariants over the existing rows (nothing is changed).
 * 2. The server's own read and write paths, run with real queries inside a
 *    transaction that is always rolled back, so no test record is left behind.
 *
 * Run with `npm run smoke:db`.
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { applyGraphAction, loadGraph, type GraphDb } from "../src/lib/server/graph-actions";

config({ path: ".env.local" });
config();

const rawConnectionString = process.env.DATABASE_URL ?? process.env.DIRECT_URL;
if (!rawConnectionString) throw new Error("DATABASE_URL or DIRECT_URL is required.");
const connectionUrl = new URL(rawConnectionString);
if (connectionUrl.searchParams.get("sslmode") === "require" && !connectionUrl.searchParams.has("uselibpqcompat")) {
  connectionUrl.searchParams.set("uselibpqcompat", "true");
}
const prisma = new PrismaClient({ adapter: new PrismaPg(connectionUrl.toString()) });

class Rollback extends Error {}

async function checkExistingRows(): Promise<void> {
  const relationships = await prisma.relationship.findMany({ include: { perspectives: true } });
  for (const relationship of relationships) {
    const participants = [relationship.personAId, relationship.personBId];
    const holders = relationship.perspectives.map((perspective) => perspective.personId);
    assert.ok(holders.every((holder) => participants.includes(holder)), `${relationship.id}: perspective held by a non-participant`);
    assert.ok(holders.includes(relationship.proposedByPersonId), `${relationship.id}: proposer has no perspective`);
    assert.equal(relationship.confirmed, holders.length === 2, `${relationship.id}: confirmed flag disagrees with acknowledgments`);
    assert.equal(relationship.confirmed, relationship.confirmedAt !== null, `${relationship.id}: confirmed_at disagrees with confirmed`);
  }
  console.log(`Invariants hold for ${relationships.length} relationships and ${relationships.reduce((n, r) => n + r.perspectives.length, 0)} perspectives.`);

  // Compare with the last backup taken before the relationship migration, when one is available.
  const directory = join(process.cwd(), "backups");
  const backups = existsSync(directory) ? readdirSync(directory).filter((name) => name.endsWith(".json")).sort() : [];
  type Legacy = { id: string; category?: number; proposed_by_person_id: string; confirmed: boolean };
  const before = backups
    .map((name) => JSON.parse(readFileSync(join(directory, name), "utf8")) as { tables?: { relationships?: Legacy[] }; relationships?: Legacy[] })
    .map((dump) => dump.tables?.relationships ?? dump.relationships ?? [])
    .filter((rows) => rows.length > 0 && rows.every((row) => row.category !== undefined))
    .pop();
  if (!before) {
    console.log("No pre-migration backup found; skipped the before/after comparison.");
    return;
  }
  const now = new Map(relationships.map((relationship) => [relationship.id, relationship]));
  let attributed = 0;
  let unattributed = 0;
  for (const old of before) {
    const current = now.get(old.id);
    if (!current) continue; // removed through the app since the backup
    assert.equal(current.confirmed, old.confirmed, `${old.id}: confirmation changed`);
    assert.equal(current.proposedByPersonId, old.proposed_by_person_id, `${old.id}: proposer changed`);
    const proposer = current.perspectives.find((perspective) => perspective.personId === old.proposed_by_person_id);
    if (current.legacyCategory !== null) {
      assert.equal(current.legacyCategory, old.category, `${old.id}: legacy value altered`);
      unattributed += 1;
    } else if (proposer?.closeness === old.category) {
      attributed += 1;
    }
  }
  const survived = before.filter((old) => now.has(old.id)).length;
  console.log(
    `Pre-migration backup: ${survived} of ${before.length} relationships present; old value attributed to the proposer in ${attributed}, kept unattributed in ${unattributed}` +
      (survived - attributed - unattributed > 0 ? `, changed since by its owner in ${survived - attributed - unattributed}.` : "."),
  );
}

async function exerciseServerPaths(): Promise<void> {
  const tag = `smoke-${Date.now().toString(36)}`;
  const [alice, bob, carol, ghost] = ["alice", "bob", "carol", "ghost"].map((name) => `${tag}-${name}`);
  const tie = `${tag}-tie`;
  try {
    await prisma.$transaction(
      async (tx: GraphDb) => {
        for (const id of [alice, bob, carol]) {
          await tx.person.create({ data: { id, name: id, claimed: true, claimToken: `${id}-token` } });
          await tx.account.create({ data: { personId: id, username: id.replaceAll("-", "_").slice(-24), passwordHash: "scrypt:00:00" } });
        }
        const ok = async (viewer: string, body: unknown) => assert.deepEqual(await applyGraphAction(tx, viewer, body), { ok: true });
        const refused = async (viewer: string, body: unknown, status: number) => {
          const result = await applyGraphAction(tx, viewer, body);
          assert.ok(!result.ok && result.status === status, `expected ${status}, got ${JSON.stringify(result)}`);
        };
        const tieFor = async (viewer: string) => (await loadGraph(tx, viewer)).relationships.find((r) => r.id === tie);

        await ok(alice, { action: "insertRelationship", relationship: { id: tie, personAId: alice, personBId: bob, closeness: 5 } });
        assert.equal((await tieFor(alice))?.mine?.closeness, 5);
        assert.equal((await tieFor(bob))?.confirmed, false);
        assert.equal((await tieFor(bob))?.mine, undefined);
        assert.equal(await tieFor(carol), undefined, "a pending relationship reached a third party");

        await refused(bob, { action: "updateRelationship", id: tie, patch: { closeness: 2 } }, 403);
        await refused(alice, { action: "updateRelationship", id: tie, patch: { confirmed: true } }, 403);
        await ok(bob, { action: "updateRelationship", id: tie, patch: { confirmed: true, closeness: 2, kinds: ["family"] } });
        assert.deepEqual((await tieFor(bob))?.mine, { closeness: 2, kinds: ["family"] });
        assert.equal((await tieFor(alice))?.mine?.closeness, 5);
        assert.deepEqual(Object.keys((await tieFor(carol)) ?? {}).sort(), ["confirmed", "createdAt", "id", "personAId", "personBId", "proposedByPersonId"]);
        await refused(carol, { action: "updateRelationship", id: tie, patch: { closeness: 1 } }, 403);

        // The database itself refuses a perspective for a non-participant. A
        // failed statement aborts a Postgres transaction, so use a savepoint.
        await tx.$executeRawUnsafe("SAVEPOINT participant_check");
        await assert.rejects(tx.relationshipPerspective.create({ data: { relationshipId: tie, personId: carol, closeness: 3 } }));
        await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT participant_check");

        await ok(alice, {
          action: "addConnectedPerson",
          person: { id: ghost, name: "Smoke Ghost" },
          relationship: { id: `${tag}-ghost-tie`, personAId: alice, personBId: ghost, closeness: 3 },
        });
        assert.equal((await loadGraph(tx, alice)).people.find((p) => p.id === ghost)?.canInvite, true);
        assert.ok(!(await loadGraph(tx, bob)).people.some((p) => p.id === ghost), "a placeholder reached an unconnected member");
        await refused(bob, { action: "insertRelationship", relationship: { id: `${tag}-steal`, personAId: bob, personBId: ghost, closeness: 3 } }, 403);

        process.env.CIRCLE_ENABLE_OBSERVATIONS = "1";
        await ok(carol, { action: "observeRelationship", personAId: bob, personBId: alice });
        await ok(carol, { action: "retractObservation", personAId: alice, personBId: bob });
        delete process.env.CIRCLE_ENABLE_OBSERVATIONS;

        await ok(alice, { action: "deleteRelationship", id: `${tag}-ghost-tie` });
        assert.equal(await tx.person.findUnique({ where: { id: ghost } }), null, "orphaned placeholder was not removed");
        await ok(bob, { action: "deleteRelationship", id: tie });
        throw new Rollback();
      },
      { timeout: 60_000, maxWait: 15_000 },
    );
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  }
  const leftovers = await prisma.person.count({ where: { id: { startsWith: tag } } });
  assert.equal(leftovers, 0, "smoke records were not rolled back");
  console.log("Server read and write paths work against the real schema; all smoke records rolled back.");
}

checkExistingRows()
  .then(exerciseServerPaths)
  .then(async () => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error(error instanceof Error ? error.message : "Smoke check failed.");
    await prisma.$disconnect();
    process.exit(1);
  });
