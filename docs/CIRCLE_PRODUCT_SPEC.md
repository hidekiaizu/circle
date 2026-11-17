# Circle — Product Spec (local)

Last updated: 2026-11-17 · Status: draft; relationship model (§3, R5–R15, R23) reflects what is built.

> **Source note.** The full vision document (Google Doc) returned HTTP 401 to
> the audit tooling and was **not read**. Everything here derives from the
> eight product principles in the Phase 1 prompt plus what the repository
> already does. Sections marked **Open** need the vision doc or a decision.

## 1. What Circle is

A collaborative **Social Atlas** that grows into a **Social Navigator**: friends
jointly build one living graph of real-world relationships, see how their
communities overlap, understand how they are connected to anyone else, and
eventually get help making introductions and meeting in person.

Initial community: CMU students (per the current UI copy and README).

## 2. Principles (binding)

| # | Principle | Requirement it implies |
|---|-----------|------------------------|
| P1 | The graph is the product | The graph is the home surface; every feature starts from or returns to it. |
| P2 | One shared network | All members read and write a single underlying graph; no per-user copies. |
| P3 | First-person authority | A person's statements about their own ties are authoritative. Statements about other people's ties are stored separately, attributed, and lower-authority. |
| P4 | Three distinct kinds of connection | **Direct tie** (two people know each other), **indirect connection** (a path through others), and **shared context** (same club, class, dorm…) are separate concepts in data and in the UI. A shared context never becomes a tie by itself. |
| P5 | Closeness is directional and private | Each endpoint holds their own assessment of a tie. By default nobody else, including the other endpoint, sees it. |
| P6 | Network-first discovery | Suggestions rank by network proximity first; contexts and interests are supporting evidence. |
| P7 | Consent and authenticity over growth | No tie is presented as fact until both endpoints agree. People who have not joined are exposed minimally. Nothing rewards adding ties for their own sake. |
| P8 | Retention through utility | People return because Circle told them something true and useful, not because of streaks, feeds, or counts. |

## 3. Core objects

- **Person** — a node. Either *claimed* (has an account) or a *placeholder*
  (named by one member, not yet joined, private to that member).
- **Tie** — two people know each other directly. It is either *one-sided*
  (reported by one of them) or *mutual* (acknowledged by both). A tie has no
  closeness of its own.
- **Perspective** — one participant's own view of one tie: their
  acknowledgment, their private **closeness** (five levels, optional), and
  **kinds** (family, partner; not exclusive, independent of closeness). At
  most two per tie, one per participant, each writable only by its owner.
- **Indirect connection** — a path through other people's ties. Computed,
  never stored. Knowing *of* someone is not a tie.
- **Context** — a club, class, dorm, major, hometown, or other shared setting.
  Sharing one never creates or strengthens a tie.
- **Observation** — a third party's suggestion that two other people know each
  other. Carries no closeness or kind, never becomes a tie by itself, can be
  retracted by its author.
- **Invitation** — a single-use, expiring link that lets a placeholder's real
  owner claim it. Only the member who added the placeholder may issue it.
- **Event** — an append-only record of a graph change, used for "what's new"
  (not built).

How sure Circle is that a tie exists, strongest first: mutual tie, one-sided
tie, observation. Closeness never raises or lowers this.

## 4. Requirements

### 4.1 Access and identity
- R1. Circle is private to invited members. No graph data is readable without
  a session.
- R2. A person joins only by claiming a placeholder through an invitation.
- R3. A member edits only their own profile, their own ties, and their own
  assessments.
- R4. A member can leave. Deactivation (reversible, hides everything) and
  deletion (permanent) are separate. Deletion must not leave a publicly
  identifiable profile behind, and should not silently erase more of other
  people's records than necessary. **Open:** the exact rules; today deletion is
  a password-confirmed hard delete of the person and every tie they are in.

### 4.2 Ties and confirmation
- R5. A member proposes a tie to an existing person or to a new placeholder.
- R6. A tie is confirmed only by the endpoint who did not propose it.
- R7. The other endpoint can decline; a declined tie is not shown to anyone
  else and is not silently re-proposable. *(Built: declining removes it.
  Not built: remembering the decline.)*
- R7a. A one-sided tie is visible only to its two people.
- R7b. Acknowledging a tie is separate from rating it; a person may do the
  first without the second.
- R8. Pending requests are surfaced to the recipient without them having to
  hunt (an inbox, a badge on entry).
- R9. Either endpoint can remove a confirmed tie.

### 4.3 Closeness
- R10. Each endpoint records their own closeness for a tie on the existing
  five-level scale (Familiar → Very Close Friend).
- R11. One endpoint changing their closeness never changes the other's.
- R12. Closeness is visible only to its author. **Decided:** the shared graph
  shows no closeness signal. Everyone sees mutual-or-not; a member also sees
  their own closeness on their own ties. Private ratings are never averaged or
  otherwise combined into anything another person can observe, including
  layout.
- R12a. Kinds (family, partner) are private to their author. **Open:** when,
  if ever, a kind is shown to others.

### 4.4 Placeholders (people who have not joined)
- R13. A placeholder carries a name only; no member may add attributes to it.
- R14. Only a member with a tie to a placeholder may invite it, and one
  member cannot invalidate another member's outstanding invitation.
- R15. **Decided:** a placeholder is visible only to members tied to it.
  Temporary private duplicates of the same real person are acceptable.
- R15a. Placeholders are never merged on a name match. Merging happens only
  when the claimed person accepts a specific member's "is this you?" request,
  and it preserves who reported the tie and when.

### 4.5 Contexts
- R16. Contexts are first-class and shared (two people in "Scotch'n'Soda" are
  in the *same* context, not two matching strings).
- R17. The graph can be viewed through a context: color, group, or filter by
  it; show overlap between contexts.
- R18. Shared context is shown as a reason, never drawn as a tie.

### 4.6 Graph experience
- R19. On entry, a member sees themselves and their neighborhood first, with
  an obvious way out to the whole network.
- R20. For any other person, Circle answers "how am I connected to them?"
  (shortest paths through confirmed ties, mutual ties, shared contexts).
- R21. Search finds people by name and by context.
- R22. The graph stays usable on a phone and with a few thousand people.

### 4.7 Collaboration
- R23. Members can record observations about others' ties (P3). Observations
  are attributed to their author, cannot carry closeness or kind, cannot change
  anything a participant has said, and never appear in the shared graph unless
  both subjects create and acknowledge the tie themselves. *(Storage and rules
  built; the feature is switched off until the subjects' consent flow exists.)*
- R24. Changes by others appear without a manual refresh and without
  disturbing what the member is looking at.

### 4.8 Discovery
- R25. Suggestions for *me* rank by: mutual confirmed ties, then path
  distance, then shared contexts. Each suggestion states its reasons.
- R26. Suggestions never reveal private closeness or undisclosed ties.

### 4.9 Returning
- R27. On return, a member sees what changed that concerns them: requests
  awaiting them, their requests that were accepted, people who joined near
  them, new overlaps between their communities.

### 4.10 Social Navigator (later)
- R28. Ask for an introduction along a path; the intermediary consents before
  either side learns of the request's outcome.
- R29. Context- and network-aware prompts for real-world interaction.
  **Open** — needs the vision doc.

## 5. Non-goals

- Public profiles, follower counts, feeds, likes, streaks, or leaderboards.
- Importing contacts or scraping other networks to pre-populate people.
- Showing anyone a ranking of how close others feel to them.
- Messaging (until the Navigator phase defines a consented introduction flow).

## 6. Engineering constraints

- Supabase Postgres remains the system of record.
- Existing accounts, sessions, people, and relationships are preserved; schema
  changes are additive, with backfills, and reversible.
- No destructive migrations and no production deploys without explicit
  sign-off.
- No dependency or architecture changes without demonstrated need.

## 7. Open questions

1. Contents of the vision doc (inaccessible) — especially Navigator scope.
2. R4: deactivation and deletion rules.
3. R7: whether a decline is remembered.
4. R12a: when a relationship kind may be shown to others.
5. R23: who sees an observation, and whether its author is named.
6. Whether Circle stays single-community (CMU) or needs multiple networks
   (the existing `communities` table suggests the latter).
7. Account recovery: usernames have no email or phone today.
