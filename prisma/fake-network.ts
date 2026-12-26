/**
 * Adds the made-up people from the design preview to the real database, so the
 * signed-in app can be tried at a realistic size, and removes them again.
 *
 *   npm run fake:add
 *   npm run fake:remove
 *
 * The originator takes the preview viewer's place. Every record's id starts
 * with "fake-"; removal deletes exactly those people and, by cascade, their
 * accounts and connections. No other member is connected to them.
 */
import { randomBytes } from "node:crypto";
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { ME } from "../src/app/preview/fixtures";
import { LARGE_NETWORK } from "../src/app/preview/large-network";

config({ path: ".env.local" });
config();

const rawConnectionString = process.env.DATABASE_URL ?? process.env.DIRECT_URL;
if (!rawConnectionString) throw new Error("DATABASE_URL or DIRECT_URL is required.");
const connectionUrl = new URL(rawConnectionString);
if (connectionUrl.searchParams.get("sslmode") === "require" && !connectionUrl.searchParams.has("uselibpqcompat")) {
  connectionUrl.searchParams.set("uselibpqcompat", "true");
}
const prisma = new PrismaClient({ adapter: new PrismaPg(connectionUrl.toString()) });

const ORIGINATOR_ID = "p-originator-hideki";
const PREFIX = "fake-";
const isFake = { id: { startsWith: PREFIX } };
const personId = (id: string) => (id === ME ? ORIGINATOR_ID : PREFIX + id);

async function add() {
  // Unclaimed entries belong to whoever added them, so only members are faked.
  const members = LARGE_NETWORK.people.filter((person) => person.claimed && person.id !== ME);
  const included = new Set([ME, ...members.map((person) => person.id)]);
  const ties = LARGE_NETWORK.relationships.filter((tie) => included.has(tie.personAId) && included.has(tie.personBId));
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    if (await tx.person.count({ where: isFake })) throw new Error("The fake network is already there; nothing was changed.");
    await tx.person.findUniqueOrThrow({ where: { id: ORIGINATOR_ID } });
    await tx.person.createMany({
      data: members.map(({ id, name, attributes }) => ({
        id: personId(id), name, claimed: true, claimToken: randomBytes(32).toString("hex"),
        major: attributes?.major || null, year: attributes?.year || null, residence: attributes?.residence || null,
        hometown: attributes?.hometown || null, clubs: attributes?.clubs ?? [],
      })),
    });
    // An account makes them visible as members. This is not a valid hash, so no password can sign in.
    await tx.account.createMany({
      data: members.map(({ id }) => ({
        personId: personId(id), username: `fake_${id.replaceAll("-", "_")}`, passwordHash: "disabled",
      })),
    });
    await tx.relationship.createMany({
      data: ties.map((tie) => ({
        id: PREFIX + tie.id, personAId: personId(tie.personAId), personBId: personId(tie.personBId),
        proposedByPersonId: personId(tie.proposedByPersonId ?? tie.personAId),
        confirmed: tie.confirmed, confirmedAt: tie.confirmed ? now : null,
      })),
    });
    // Everyone who acknowledges a tie holds a perspective on it: both people once confirmed, else its proposer.
    await tx.relationshipPerspective.createMany({
      data: ties.flatMap((tie, index) =>
        [tie.personAId, tie.personBId]
          .filter((id) => tie.confirmed || id === tie.proposedByPersonId)
          .map((id, side) => ({
            relationshipId: PREFIX + tie.id, personId: personId(id),
            closeness: id === ME ? tie.mine?.closeness ?? null : 2 + ((index + side) % 4),
          })),
      ),
    });
  }, { timeout: 60_000, maxWait: 15_000 });
  console.log(`Added ${members.length} fake people and ${ties.length} connections. Undo with: npm run fake:remove`);
}

async function remove() {
  const { count } = await prisma.person.deleteMany({ where: isFake });
  console.log(`Removed ${count} fake people and all of their connections.`);
}

const command = process.argv[2];
const run = command === "add" ? add : command === "remove" ? remove : null;
if (!run) throw new Error("Use: fake-network.ts add | remove");
run()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Fake network failed.");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
