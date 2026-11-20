import { removeRelationship } from "./store-core";
import type { GraphData, MyPerspective, Relationship } from "./types";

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

export function connectionStatus(tie?: Relationship) {
  if (!tie) return "No direct connection recorded";
  if (tie.confirmed) return "You both say you know each other";
  return tie.mine ? "Waiting for their acknowledgment" : "They say they know you";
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
    ? [...data.people, { ...change.person, createdAt, claimed: false, claimToken: "", canInvite: true }]
    : data.people;
  return { people, relationships: [...data.relationships, {
    id, personAId, personBId, createdAt, confirmed: false, proposedByPersonId: me, mine: { closeness, kinds },
  }] };
}
