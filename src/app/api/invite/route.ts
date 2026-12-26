import { randomBytes } from "node:crypto";
import { db } from "@/lib/server/db";
import { currentPersonId, sameOrigin } from "@/lib/server/auth";
import { publicOrigin } from "@/lib/server/origin";
import { tokenHash } from "@/lib/credentials";
import { placeholderSteward } from "@/lib/visibility";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const owner = await currentPersonId();
  if (!owner) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  const id = body?.personId;
  if (typeof id !== "string" || id === owner) return new Response(null, { status: 400 });
  const person = await db.person.findUnique({ where: { id }, include: { account: true } });
  if (!person || person.account) return new Response(null, { status: 404 });
  // Issuing a link replaces the previous one, so only one member may do it:
  // otherwise anyone connected to a placeholder could take over its invitation.
  const relationships = await db.relationship.findMany({ where: { OR: [{ personAId: id }, { personBId: id }] } });
  if (placeholderSteward(id, person.createdByPersonId, relationships) !== owner) return new Response(null, { status: 404 });
  const token = randomBytes(32).toString("hex");
  await db.person.update({ where: { id }, data: {
    claimToken: tokenHash(token), claimTokenExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60_000),
  } });
  return Response.json({ url: `${publicOrigin(request)}/claim/${token}` }, { headers: { "Cache-Control": "no-store" } });
}
