import { db } from "@/lib/server/db";
import { tokenHash } from "@/lib/credentials";
import { placeholderSteward } from "@/lib/visibility";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!/^[a-f0-9]{64}$/.test(token)) return new Response(null, { status: 404 });
  const person = await db.person.findUnique({ where: { claimToken: tokenHash(token) }, include: { account: true } });
  if (!person || person.account || !person.claimTokenExpiresAt || person.claimTokenExpiresAt <= new Date()) {
    return new Response(null, { status: 404 });
  }
  // Whoever may issue this link is the one who sent it.
  const relationships = await db.relationship.findMany({ where: { OR: [{ personAId: person.id }, { personBId: person.id }] } });
  const inviterId = placeholderSteward(person.id, person.createdByPersonId, relationships);
  const inviter = inviterId ? await db.person.findUnique({ where: { id: inviterId } }) : null;
  return Response.json({ name: person.name, invitedBy: inviter?.name ?? null }, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
