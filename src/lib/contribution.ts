import { removeRelationship } from "./store-core";
import type { GraphData, MyPerspective, Person, Relationship } from "./types";

export type Contribution =
  | { action: "insertRelationship"; relationship: Report }
  | { action: "addConnectedPerson"; person: { id: string; name: string }; relationship: Report }
  | { action: "updateRelationship"; id: string; patch: MyPerspective & { confirmed?: true } }
  | { action: "deleteRelationship"; id: string; pendingOnly?: boolean };

type Report = Pick<Relationship, "id" | "personAId" | "personBId"> & MyPerspective;

export function incomingRequests(data: GraphData, me: string | null) {
  return data.relationships.filter(r => me && !r.confirmed && r.proposedByPersonId &&
    r.proposedByPersonId !== me && (r.personAId === me || r.personBId === me));
}

/**
 * The request a member with no confirmed connections should answer first: the
 * one from whoever invited them, otherwise the oldest. Null once they have a
 * connection, or when nothing is waiting.
 */
export function firstRequest(data: GraphData, me: string | null): Relationship | null {
  if (data.relationships.some(r => r.confirmed && (r.personAId === me || r.personBId === me))) return null;
  const requests = incomingRequests(data, me);
  const invitedBy = data.people.find(person => person.id === me)?.invitedByPersonId;
  return requests.find(r => r.proposedByPersonId === invitedBy) ?? requests[0] ?? null;
}

/** Confirm a request without rating it, or decline it. */
export function answerRequest(id: string, accept: boolean): Contribution {
  return accept
    ? { action: "updateRelationship", id, patch: { confirmed: true, closeness: null, kinds: [] } }
    : { action: "deleteRelationship", id, pendingOnly: true };
}

/** Where things stand between someone and me. */
export function connectionStatus(person: Person, tie?: Relationship): string {
  if (!person.claimed) return "Not on Circle yet";
  if (!tie) return "Not connected to you";
  if (tie.confirmed) return "You know each other";
  return tie.mine ? "Waiting for them to confirm" : "Says you know each other";
}

// Apply a successful server write to the viewer's projected graph. Polling can
// deliver the same write first, so insertions are idempotent by record ID.
export function applyContribution(data: GraphData, me: string, change: Contribution): GraphData {
  if (change.action === "deleteRelationship") return removeRelationship(data, change.id);
  if (change.action === "updateRelationship") {
    const { closeness, kinds, confirmed } = change.patch;
    return { ...data, relationships: data.relationships.map(r => r.id === change.id
      ? { ...r, confirmed: r.confirmed || !!confirmed, mine: { closeness, kinds } } : r) };
  }
  const { id, personAId, personBId, closeness, kinds } = change.relationship;
  if (data.relationships.some(r => r.id === id)) return data;
  const createdAt = new Date().toISOString();
  const people = change.action === "addConnectedPerson" && !data.people.some(p => p.id === change.person.id)
    ? [...data.people, { ...change.person, createdAt, claimed: false, canInvite: true }]
    : data.people;
  return { people, relationships: [...data.relationships, {
    id, personAId, personBId, createdAt, confirmed: false, proposedByPersonId: me, mine: { closeness, kinds },
  }] };
}
