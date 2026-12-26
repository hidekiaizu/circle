import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";
import { createSession, sameOrigin } from "@/lib/server/auth";
import { normalizeUsername, verifyPassword } from "@/lib/credentials";

const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60_000;

/** The same answer whatever went wrong, so it never says whether an account exists or is locked. */
function refuse() {
  return NextResponse.json({
    error: "That username and password don’t match. After 5 wrong tries, signing in is paused for 15 minutes.",
  }, { status: 401 });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  const username = typeof body?.username === "string" ? normalizeUsername(body.username) : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!username || !password || password.length > 128) return refuse();
  const account = await db.account.findUnique({ where: { username } });
  // Count the attempt before checking the password, in one statement, so
  // guesses sent in parallel cannot all slip in before the lock takes hold.
  const now = new Date();
  if (!account || !(await db.$executeRaw`
    UPDATE "accounts" SET
      "failed_logins" = CASE WHEN "failed_logins" + 1 >= ${MAX_ATTEMPTS} THEN 0 ELSE "failed_logins" + 1 END,
      "locked_until" = CASE WHEN "failed_logins" + 1 >= ${MAX_ATTEMPTS} THEN ${new Date(now.getTime() + LOCK_MS)}::timestamptz END
    WHERE "id" = ${account.id}::uuid AND ("locked_until" IS NULL OR "locked_until" <= ${now}::timestamptz)`)) {
    return refuse();
  }
  if (!(await verifyPassword(password, account.passwordHash))) return refuse();
  await db.account.update({ where: { id: account.id }, data: { failedLogins: 0, lockedUntil: null } });
  await createSession(account.personId);
  return NextResponse.json({ ok: true });
}
