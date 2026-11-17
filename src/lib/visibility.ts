/**
 * Who may see what in the shared graph, and who may invite a placeholder.
 *
 * Pure and framework-agnostic so the rules can be unit tested; the route
 * handlers are the only callers that touch the database.
 */

import {
  isCategory,
  isRelationshipKind,
  type Relationship,
  type RelationshipKind,
} from "./types";

export interface VisibilityPerson {
  id: string;
  /** Whether a real user has claimed this profile (it has an account). */
  hasAccount: boolean;
}

export interface VisibilityTie {
  id: string;
  personAId: string;
  personBId: string;
  proposedByPersonId: string;
  confirmed: boolean;
  createdAt: Date;
}

function involves(tie: Pick<VisibilityTie, "personAId" | "personBId">, personId: string): boolean {
  return tie.personAId === personId || tie.personBId === personId;
}

/**
 * The part of the graph a member may read.
 *
 * - A relationship is visible once confirmed; until then only its two
 *   endpoints see it.
 * - A claimed person is visible to every member. A placeholder (unclaimed) is
 *   visible only to members who have a relationship with it.
 */
export function visibleGraph<P extends VisibilityPerson, T extends VisibilityTie>(
  viewerId: string,
  people: readonly P[],
  relationships: readonly T[],
): { people: P[]; relationships: T[] } {
  const tiedToViewer = new Set<string>();
  for (const tie of relationships) {
    if (tie.personAId === viewerId) tiedToViewer.add(tie.personBId);
    else if (tie.personBId === viewerId) tiedToViewer.add(tie.personAId);
  }

  const visiblePeople = people.filter(
    (person) =>
      person.id === viewerId || person.hasAccount || tiedToViewer.has(person.id),
  );
  const visibleIds = new Set(visiblePeople.map((person) => person.id));

  return {
    people: visiblePeople,
    relationships: relationships.filter(
      (tie) =>
        (tie.confirmed || involves(tie, viewerId)) &&
        visibleIds.has(tie.personAId) &&
        visibleIds.has(tie.personBId),
    ),
  };
}

/**
 * The single member allowed to issue (and so replace) a placeholder's
 * invitation: the member who created it while they still have a relationship
 * with it, otherwise the proposer of its oldest remaining relationship.
 * Returns null when nobody qualifies.
 */
export function placeholderSteward(
  placeholderId: string,
  createdByPersonId: string | null,
  relationships: readonly VisibilityTie[],
): string | null {
  const ties = relationships
    .filter(
      (tie) =>
        involves(tie, placeholderId) && tie.proposedByPersonId !== placeholderId,
    )
    .sort(
      (a, b) =>
        a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id),
    );
  if (ties.length === 0) return null;
  if (
    createdByPersonId &&
    ties.some((tie) => tie.proposedByPersonId === createdByPersonId)
  ) {
    return createdByPersonId;
  }
  return ties[0].proposedByPersonId;
}

/** One participant's stored view of a relationship. */
export interface StoredPerspective {
  personId: string;
  closeness: number | null;
  /** Database enum values, e.g. "FAMILY". */
  kinds: readonly string[];
}

/** A relationship row with both participants' perspectives. */
export interface StoredTie extends VisibilityTie {
  legacyCategory: number | null;
  perspectives: readonly StoredPerspective[];
}

/**
 * The representation of a relationship that one member receives.
 *
 * Built field by field so nothing private can ride along: the only closeness
 * and kinds included are the viewer's own, and only when the viewer is a
 * participant. Everyone else gets existence and acknowledgment, nothing more.
 * Callers must first decide the relationship is visible (see visibleGraph).
 */
export function relationshipForViewer(viewerId: string, tie: StoredTie): Relationship {
  const shared: Relationship = {
    id: tie.id,
    personAId: tie.personAId,
    personBId: tie.personBId,
    createdAt: tie.createdAt.toISOString(),
    confirmed: tie.confirmed,
    proposedByPersonId: null,
  };
  if (!involves(tie, viewerId)) return shared;

  shared.proposedByPersonId = tie.proposedByPersonId;
  const own = tie.perspectives.find((perspective) => perspective.personId === viewerId);
  if (own) {
    shared.mine = {
      closeness: own.closeness !== null && isCategory(own.closeness) ? own.closeness : null,
      kinds: own.kinds
        .map((kind) => kind.toLowerCase())
        .filter((kind): kind is RelationshipKind => isRelationshipKind(kind)),
    };
  }
  // The hint is for someone who has acknowledged the relationship but not rated it.
  if (shared.mine && shared.mine.closeness === null && tie.legacyCategory !== null && isCategory(tie.legacyCategory)) {
    shared.legacyCloseness = tie.legacyCategory;
  }
  return shared;
}
