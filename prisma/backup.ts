import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

config({ path: ".env.local" });
config();

const rawConnectionString = process.env.DATABASE_URL ?? process.env.DIRECT_URL;
if (!rawConnectionString) {
  throw new Error("DATABASE_URL or DIRECT_URL is required to back up Circle.");
}

const connectionUrl = new URL(rawConnectionString);
if (
  connectionUrl.searchParams.get("sslmode") === "require" &&
  !connectionUrl.searchParams.has("uselibpqcompat")
) {
  connectionUrl.searchParams.set("uselibpqcompat", "true");
}

const prisma = new PrismaClient({ adapter: new PrismaPg(connectionUrl.toString()) });

// Raw rows of every public table, so the dump keeps working as the schema
// changes. The file contains password and token hashes: backups/ is gitignored
// and must stay local.
async function main() {
  const tables = await prisma.$queryRaw<Array<{ relname: string }>>`
    SELECT relname FROM pg_class
    WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'
    ORDER BY relname
  `;
  const dump: Record<string, unknown[]> = {};
  for (const { relname } of tables) {
    // Table names come from the catalog and are quoted, never from input.
    dump[relname] = await prisma.$queryRawUnsafe(`SELECT * FROM "${relname.replaceAll('"', '""')}"`);
  }
  const takenAt = new Date().toISOString();
  const directory = join(process.cwd(), "backups");
  mkdirSync(directory, { recursive: true });
  const file = join(directory, `circle-${takenAt.replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify({ takenAt, tables: dump }, null, 2), { mode: 0o600 });
  const counts = Object.entries(dump).map(([name, rows]) => `${name}: ${rows.length}`).join(", ");
  console.log(`Backup written: ${file}\n${counts}`);
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error(error instanceof Error ? error.message : "Backup failed.");
    await prisma.$disconnect();
    process.exit(1);
  });
