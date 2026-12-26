import { db } from "@/lib/server/db";
import { currentPersonId, sameOrigin } from "@/lib/server/auth";
import { applyGraphAction, loadGraph, type ActionResult } from "@/lib/server/graph-actions";

function deny() { return Response.json({ error: "Not authorized." }, { status: 403 }); }

/** Thrown inside the transaction so a refused action leaves nothing behind. */
class Refused extends Error {
  constructor(readonly result: Extract<ActionResult, { ok: false }>) { super(result.error); }
}

export async function GET() {
  const owner = await currentPersonId();
  if (!owner) return deny();
  return Response.json(await loadGraph(db, owner), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return deny();
  const owner = await currentPersonId();
  if (!owner) return deny();
  const body = await request.json().catch(() => null);
  try {
    await db.$transaction(async tx => {
      const result = await applyGraphAction(tx, owner, body);
      if (!result.ok) throw new Refused(result);
    });
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Refused) return Response.json({ error: error.result.error }, { status: error.result.status });
    return Response.json({ error: "Couldn’t save that. Try again." }, { status: 409 });
  }
}
