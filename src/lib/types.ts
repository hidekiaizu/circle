/**
 * Core domain types for Circle's shared social graph, as one signed-in member
 * receives it.
 *
 * A Person is a claimable profile node. A Relationship says two people know
 * each other directly and whether both acknowledge it. How close they are is
 * not a property of the relationship: each participant holds their own private
 * closeness, and a member only ever receives their own.
 */

/** Closeness levels, 1 (weakest) to 5 (strongest). */
export const CATEGORY = {
  Familiar: 1,
  Acquaintance: 2,
  Friend: 3,
  CloseFriend: 4,
  VeryCloseFriend: 5,
} as const;

export type Category = (typeof CATEGORY)[keyof typeof CATEGORY];

/** Human-readable labels for each category value. */
export const CATEGORY_LABELS: Record<Category, string> = {
  1: "Familiar",
  2: "Acquaintance",
  3: "Friend",
  4: "Close Friend",
  5: "Very Close Friend",
};

/**
 * Behavioral definitions so classifications are consistent rather than
 * guessed. Shown under the picker when choosing one.
 */
export const CATEGORY_DEFINITIONS: Record<Category, string> = {
  1: "You recognize each other and might nod or say hi, but haven't really talked.",
  2: "You've had real conversations and know a few basics about each other, but don't seek each other out.",
  3: "You hang out intentionally and stay in loose contact.",
  4: "You talk regularly, share personal things, and make time for each other.",
  5: "One of the people you rely on most; frequent contact and deep trust.",
};

/** Ordered list of categories for building menus. */
export const CATEGORY_OPTIONS: {
  value: Category;
  label: string;
  definition: string;
}[] = ([1, 2, 3, 4, 5] as Category[]).map((value) => ({
  value,
  label: CATEGORY_LABELS[value],
  definition: CATEGORY_DEFINITIONS[value],
}));

export function isCategory(value: number): value is Category {
  return value >= 1 && value <= 5 && Number.isInteger(value);
}

/**
 * Profile attributes for a person. Every field is optional so unclaimed nodes
 * and partially completed profiles remain valid.
 */
export interface PersonAttributes {
  /** Academic major, for example "Computer Science". */
  major?: string;
  /** Class year, for example "2027" or "Junior". */
  year?: string;
  /** Current dorm or neighborhood, for example "Morewood". */
  residence?: string;
  /** Place of origin, for example "Seattle, WA". */
  hometown?: string;
  /** Clubs and organizations the person belongs to. */
  clubs?: string[];
}

export interface Person {
  id: string;
  name: string;
  createdAt: string; // ISO timestamp
  /** Whether a real user has claimed this profile as their identity. */
  claimed: boolean;
  /** Unique per-node token used by the profile's invite and claim link. */
  claimToken: string;
  /** Whether the signed-in member may issue this unclaimed profile's invite link. */
  canInvite?: boolean;
  /** Who added this person. Only sent to a member about themselves. */
  invitedByPersonId?: string;
  attributes?: PersonAttributes;
}

/**
 * What a participant may say about the nature of a relationship, beyond
 * closeness. Not mutually exclusive, and independent of closeness: a partner
 * or a relative can be at any closeness level.
 */
export const RELATIONSHIP_KINDS = ["family", "partner"] as const;
export type RelationshipKind = (typeof RELATIONSHIP_KINDS)[number];

export function isRelationshipKind(value: unknown): value is RelationshipKind {
  return RELATIONSHIP_KINDS.includes(value as RelationshipKind);
}

/** The signed-in member's own private view of one of their relationships. */
export interface MyPerspective {
  /** Null when they acknowledged the relationship without rating it. */
  closeness: Category | null;
  kinds: RelationshipKind[];
}

export interface Relationship {
  id: string;
  personAId: string;
  personBId: string;
  createdAt: string; // ISO timestamp
  /**
   * Whether both people acknowledge the relationship. False means only the
   * proposer has reported it; such a relationship is sent to its two
   * participants only.
   */
  confirmed: boolean;
  /** Who first reported it. Null unless the viewer is one of the two people. */
  proposedByPersonId: string | null;
  /**
   * Present only when the viewer is a participant who has acknowledged the
   * relationship. The other participant's perspective is never sent.
   */
  mine?: MyPerspective;
  /**
   * The single shared value recorded before closeness became private, where
   * it could not be attributed to either person. Sent only to a participant
   * who has acknowledged the relationship but not rated it, as a hint.
   */
  legacyCloseness?: Category;
}

/** The viewer's own closeness for a relationship, or null. */
export function myCloseness(relationship: Pick<Relationship, "mine">): Category | null {
  return relationship.mine?.closeness ?? null;
}

export interface GraphData {
  people: Person[];
  relationships: Relationship[];
}
