import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";
import { createSession, sameOrigin } from "@/lib/server/auth";
import { hashPassword, normalizeUsername, tokenHash, validPassword, validUsername } from "@/lib/credentials";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token : "";
  const username = typeof body?.username === "string" ? normalizeUsername(body.username) : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const problem = !/^[a-f0-9]{64}$/.test(token) ? "This invitation is invalid, expired, or already used."
    : !name || name.length > 120 ? "Enter your name, up to 120 characters."
    : !validUsername(username) ? "Usernames are 3 to 24 letters, numbers, or underscores."
    : !validPassword(password) ? "Passwords are 12 to 128 characters."
    : null;
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  const passwordHash = await hashPassword(password);
  try {
    const personId = await db.$transaction(async (tx) => {
      const person = await tx.person.findUnique({ where: { claimToken: tokenHash(token) }, include: { account: true } });
      if (!person || !person.claimTokenExpiresAt || person.claimTokenExpiresAt <= new Date() || person.account) throw new Error("INVALID_INVITE");
      const updated = await tx.person.updateMany({ where: { id: person.id, claimToken: tokenHash(token), claimTokenExpiresAt: { gt: new Date() } }, data: {
        name, claimed: true, claimToken: tokenHash(crypto.randomUUID()), claimTokenExpiresAt: null,
      } });
      if (updated.count !== 1) throw new Error("INVALID_INVITE");
      await tx.account.create({ data: { personId: person.id, username, passwordHash } });
      return person.id;
    });
    await createSession(personId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_INVITE") {
      return NextResponse.json({ error: "This invitation is invalid, expired, or already used." }, { status: 409 });
    }
    // P2002: a unique constraint, which here is the username.
    if (error instanceof Error && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "That username is already taken. Try another one." }, { status: 409 });
    }
    console.error("Claiming a profile failed", error);
    return NextResponse.json({ error: "Could not create your account. Try again in a moment." }, { status: 500 });
  }
}
