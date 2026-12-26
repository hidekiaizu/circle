# Circle — Implementation Status and Roadmap

Updated 2026-11-21 for Phase 3A on `feat/phase-2a-redesign`, from Phase 2C checkpoint `e635ad9`.

> **Read §0a through §0f first.** They record what changed after the audit.
> Sections 1–3 describe the code as audited; items since fixed are marked
> **FIXED**.

Companion: [CIRCLE_PRODUCT_SPEC.md](CIRCLE_PRODUCT_SPEC.md) (requirements R1–R29,
principles P1–P8). Existing ops doc: [supabase-setup.md](supabase-setup.md).

## 0. How this audit was done

| Checked | Result |
|---|---|
| Read all non-generated source, schema, both migrations, scripts, docs | Done |
| `npm test` | 124 / 124 pass (11 files, all pure `src/lib` logic) |
| `npm run lint`, `tsc --noEmit` | Clean |
| `next dev`, unauthenticated routes | `/` 200 sign-in; `/graph` 307 → `/`; `/api/graph` 403; `/claim/<bad>` 200 "unavailable"; POST without `Origin` 403 |
| Vision Google Doc | **Not read** — HTTP 401 |
| Signed-in journeys (claim, graph, edits) | **Not executed.** `.env.local` points at the live database (per README) and no test credentials or test database exist. Findings for these are from code reading only. |
| Live database state, deployed version, hosting | **Unknown.** Not queried. |

## 0a. Phase 0 — completed 2026-11-16

Decision: Circle has no active users, so development runs against the existing
Supabase database. No second project was created.

### Database
- **Compatibility:** `prisma migrate status` reported the database up to date
  with both repository migrations before any change.
- **Backup:** `npm run backup:db` (new, `prisma/backup.ts`) writes every row of
  the four tables to `backups/circle-<timestamp>.json` (gitignored, mode 600,
  contains credential hashes). One was taken before the migrations below:
  7 people, 7 relationships, 3 accounts, 9 sessions. There is no automated
  restore script; restoring means re-inserting from that file.
- **Migration `20261116000000_placeholder_ownership`** (applied): adds nullable
  `people.created_by_person_id` (FK to `people`, `ON DELETE SET NULL`) and an
  index. Backfilled for the 4 unclaimed profiles from the proposer of each
  one's oldest relationship. No rows or columns removed.
- **Migration `20261116010000_lock_down_public_tables`** (applied): enables RLS
  and revokes all `anon` / `authenticated` grants on every public table, and
  changes default privileges so future tables start private. No data touched.
- `npm run verify:db` now checks every public table, not a fixed list of four.

### Schema drift found (not created by any repository migration)
- Tables `communities` (1 row) and `community_members` (0 rows).
- Column `accounts.email` (nullable, unique index, no values set).
- Before the lock-down migration, `communities`, `community_members`, and
  `_prisma_migrations` had RLS **off** and full read/write grants to the
  browser roles: anyone holding the project's publishable key could read and
  modify them through Supabase's REST API. Now closed.
- These objects were left in place. Prisma ignores them. Their origin is
  unknown; decide whether to adopt them in the schema or drop them.

### Security fix 1 — unconfirmed relationship visibility (was §3.1 item 2, §3.2 item 7)
- **Confirmed.** `GET /api/graph` returned every row of both tables to any
  signed-in member.
- **Fix:** `src/lib/visibility.ts` → `visibleGraph`. A relationship is sent
  only if confirmed or the viewer is one of its endpoints. An unclaimed person
  is sent only to members who have a relationship with them. Applied in
  `src/app/api/graph/route.ts`.
- Checked against the live rows: the three members now receive 7, 3, and 4
  people and 6, 1, and 3 relationships respectively (previously 7 and 7 each).

### Security fix 2 — placeholder invitation takeover (was §3.2 item 6)
- **Confirmed**, and the precondition existed in live data: one placeholder had
  relationships proposed by two different members. `POST /api/invite` allowed
  any member with a relationship to mint the link, replacing the previous one,
  and `insertRelationship` let any member create that relationship.
- **Fix:**
  - `placeholderSteward` (same module): only the member who created a
    placeholder may issue its invitation while they still have a relationship
    with it; if they no longer do, the proposer of the oldest remaining
    relationship may. `POST /api/invite` returns 404 to everyone else.
  - `insertRelationship` now requires the other endpoint to have an account,
    so nobody can attach themselves to another member's placeholder.
  - New placeholders record `created_by_person_id`.
  - The API sends `canInvite` per person; the profile sheet shows the invite
    button only when it is set.
- Claiming through a valid link is unchanged.

### Tests
- `src/lib/visibility.test.ts` — 10 tests on the two rules.
- `src/app/api/authorization.test.ts` — 12 tests that call the real route
  handlers with an in-memory database stand-in. 8 of them fail against the
  pre-fix routes.
- Suite: 146 / 146 pass. Lint, typecheck, and `next build` clean.
- **Not done:** no signed-in browser run. No credentials for an existing
  account were available, so the UI was not exercised end to end.

### Behavior changes to be aware of
- Members no longer see other people's dashed (proposed) edges, or
  placeholders they have no relationship with. Counts and mutual-connection
  numbers are computed from what the viewer can see.
- Two members who both know the same unjoined person will each create their
  own placeholder. Merging duplicates on claim is unsolved (see §8).
- A member who has a relationship with a placeholder but did not create it
  keeps the relationship and no longer sees an invite button.

## 0b. Phase 1 — relationship model, completed 2026-11-17

### The model

| Concept | Where it lives | Who can see it |
|---|---|---|
| Two people know each other directly (a **tie**) | `relationships` row | Everyone once mutual; only the two people while one-sided |
| Who first reported it | `relationships.proposed_by_person_id` | The two people only |
| Both acknowledge it | `relationships.confirmed`, `confirmed_at` | Same as the tie |
| One person's acknowledgment + private **closeness** + **kinds** | `relationship_perspectives` (one row per participant) | That person only |
| A third party's suggestion | `relationship_observations` | Nobody yet (write path disabled) |
| The old shared value, where its author is unknown | `relationships.legacy_category` | A participant who acknowledged but has not rated, as a hint |
| Indirect connection | Not stored; a path through ties | — |
| Shared context | Not a tie; profile attributes today | — |

- A perspective row existing **is** that person's acknowledgment. Closeness is
  optional on it, so acknowledging and rating are separate acts.
- A tie is mutual exactly when both participants have a perspective. One
  person can never create or alter the other's row; a database trigger
  additionally rejects a perspective for anyone who is not a participant.
- Evidence, strongest first: mutual tie → one-sided tie → observation.
  Closeness plays no part in it.
- **Kinds** (`FAMILY`, `PARTNER`, a Postgres enum array on the perspective) are
  independent of closeness and not mutually exclusive. They are stored and
  returned to their author only; there is no UI for them yet and no rule yet
  for when a kind may be shown to anyone else.
- The "friend's girlfriend" case: not met → no tie, only a path through the
  friend. Met → a tie, each side rating it privately (e.g. Acquaintance).
  Her tie with the friend is a separate tie that either of them may mark
  `PARTNER`; it implies nothing about anyone else.

### Migrations applied to the existing database
1. `20261117000000_relationship_perspectives` — renames `relationships.category`
   to `legacy_category` (now nullable), adds `confirmed_at`, creates
   `relationship_perspectives` (+ participant trigger), the `relationship_kind`
   enum, and `relationship_observations`; backfills; enables RLS on both tables.
2. `20261117010000_legacy_category_unattributed_only` — clears `legacy_category`
   where the value was attributed to the proposer, so the column means only
   "shared value of unknown author".

A full backup was taken first (`backups/circle-2026-11-17T01-33-20-316Z.json`).
No row was deleted.

### Backfill decisions and uncertainty
- **Acknowledgment:** every proposer got a perspective (they acknowledged by
  proposing). For confirmed ties the other person got one too (they
  acknowledged by confirming).
- **Closeness attributed to the proposer** only when nobody else can have
  written it: the tie is unconfirmed, and either the other person has no
  account or the row was never edited after creation. → 6 of 7 ties.
- **Left unattributed** otherwise. The old app let either person overwrite the
  value at any time, so for a confirmed tie the author is unknowable. Neither
  person was given a closeness; the value stays in `legacy_category`. → 1 of 7.
- **Never duplicated** to both people.
- **Uncertain:** `confirmed_at` for the one pre-existing confirmed tie is its
  `updated_at`, which is the latest it can have been confirmed, not
  necessarily the moment. "Never edited" is judged by `updated_at - created_at
  ≤ 1 s`; all six such rows had a difference of 0.
- `npm run smoke:db` compares the live rows with the pre-migration backup:
  7 of 7 present, 6 attributed, 1 unattributed.

### API and authorization
- All graph reads and writes moved to `src/lib/server/graph-actions.ts`; the
  route is a thin wrapper that runs each action in a transaction and rolls
  back when it is refused.
- `GET /api/graph` builds each relationship field by field
  (`relationshipForViewer`). A non-participant receives id, the two people,
  created time, and `confirmed`. A participant additionally receives who
  proposed it, their **own** `mine: { closeness, kinds }`, and the legacy hint.
- `insertRelationship` / `addConnectedPerson` create the tie plus the
  reporter's own perspective. The tie stays one-sided.
- `updateRelationship`: `{ confirmed: true }` (optionally with closeness) is
  accepted only from the participant who has not acknowledged yet;
  `{ closeness }` / `{ kinds }` change only the caller's own row and require
  having acknowledged. There is no parameter that selects another person's row.
- `deleteRelationship`: either participant; removes both perspectives.
- `deletePerson` now requires the account password (see below).
- `observeRelationship` / `retractObservation` exist but return 404 unless
  `CIRCLE_ENABLE_OBSERVATIONS=1`. Kept off because there is no consent or
  display flow for the two subjects yet. When on: observer must be a third
  party, both subjects must be members, nothing but the pair is stored.
- Removed: the dead `addPerson` action.

### How the shared graph represents ties
- Layout forces are identical for every link. Position carries structure only.
- Width and opacity are neutral for every link except the viewer's own rated
  ties, which use the viewer's own closeness (data only they receive).
- Solid = mutual. Dashed = one-sided, and only its two people receive it.
- Removed: the "strength" blend that boosted a tie for shared major, year,
  dorm, hometown, clubs, or mutuals; the strength bar and percentage; other
  people's closeness labels in the profile and edge panels.
- The closeness filter now hides only the viewer's own ties below a level and
  defaults to showing everything.

### Deletion (interim)
- **Before:** one click hard-deleted the person; the cascade removed every tie
  they were in, and placeholders only they knew were left orphaned.
- **Now:** deletion requires re-entering the password, the dialog states the
  consequences, and placeholders left with no ties are removed with it.
- **Still true, and unresolved:** deleting a person erases the other
  participant's perspective on each of their ties. See §8.

### Unclaimed people, duplicates, invitations
- Phase 0 protections are intact and covered by tests.
- Review of the invitation-transfer rule: because nobody can attach to another
  member's placeholder any more, a placeholder with several members' ties can
  only come from old data (one exists). If its creator removes their tie, the
  member with the oldest remaining tie becomes the one who may invite. That
  member is then the only person who claims to know the placeholder, so the
  transfer is reasonable.
- **Remaining trust gap (not fixed):** a claim link is a bearer token.
  Whoever may invite can also open the link themselves and claim the
  placeholder as a second account. For a placeholder only they are tied to,
  that harms nobody else. For the one legacy multi-tie placeholder, the
  claimant could then confirm the other member's tie while impersonating that
  person.
- **Intended design for verified claiming and merging (deferred):**
  1. A member's placeholder stays private to them (as now); duplicates are expected.
  2. When someone claims an invitation, other placeholders are *never* matched
     by name. A member who has a placeholder for the same real person sends
     their own invitation to the now-claimed member ("is this you?").
  3. The claimed person accepts → that placeholder's tie is re-pointed to their
     real profile as a one-sided tie from the inviting member, keeping the
     original proposer, creation time, and the inviter's perspective. The
     claimed person still has to acknowledge it. The placeholder row is then removed.
  4. Declining leaves the placeholder untouched and tells the inviter nothing
     beyond "not accepted".
  5. For a placeholder with ties from several members, claiming does not carry
     the other members' ties across automatically; each is offered to the
     claimant for acknowledgment like any proposal.

### Community tables
- `communities(id uuid, name, slug unique, is_private default true, created_at,
  updated_at)` — 1 row (`CMU`), created 2026-11-13.
- `community_members(community_id, person_id, role default 'member', joined_at)`,
  PK on the pair, both FKs cascade — 0 rows. No triggers.
- Shape: a private, named group with member roles. It suits **explicit
  communities** (the network itself, clubs, dorms, organizations). It has no
  `kind`, so it cannot yet tell a dorm from a club, and nothing links a
  membership to a tie.
- **Recommendation:** leave unchanged now; adopt both into the Prisma schema at
  the start of the discovery phase, adding a `kind` column. (The free-text
  `major` / `year` / `residence` / `hometown` / `clubs` profile fields were
  dropped on 2026-12-26.)
  Emergent communities should be computed from the graph, never stored here.
  Shared membership stays a *context*: it must never create or strengthen a tie.
- `accounts.email` is untouched (nullable, unique, unused).

### Verification
- 175 / 175 tests pass (14 files). Lint, typecheck, and `next build` clean.
- 37 route-level tests in `src/app/api/relationships.test.ts` and 12 in
  `authorization.test.ts` call the real handlers with an in-memory stand-in for
  Prisma (`src/test/fake-db.ts`) that mirrors the database's integrity rules.
- `npm run smoke:db` ran the same server code with real queries against the
  real database inside a rolled-back transaction, including the trigger
  rejecting a non-participant's perspective, and checked invariants on the
  existing rows.
- **Not done:** no signed-in browser session. The panels, legend, filter, and
  delete dialog were changed and compile, but nobody has looked at them
  rendered.

### Known limitations of this phase
- If an old build of the app is deployed anywhere, it will fail: it reads the
  renamed `category` column.
- A pending request is still confirmed from a chevron inside the profile
  panel. Kinds have no UI. Both belong to the next (UI) phase.
- Removing a tie deletes it and both perspectives; there is no "declined" or
  "ended" state, so a declined request can be proposed again.
- `relationships.confirmed` is stored, not derived; it is written only in the
  same transaction as the second perspective, and `smoke:db` checks agreement.

Labels below: **[V]** verified by running or reading the code; **[C]** derived
from code but not observed at runtime; **[U]** unknown.

## 0c. Phase 2A — visual redesign, 2026-11-20

The map is the home screen. Warm paper, ink lines, Geist controls and Instrument
Serif headings give it the character of a printed atlas. Vermilion draws the eye
to the viewer, the selection and the primary action. Ochre and a dashed line
identify a tie awaiting confirmation. The map key uses the same marks as the
canvas. Hairline borders and a soft shadow distinguish controls from the map.

### Layout and interaction

- Desktop has floating identity, search and action controls. Opening a panel at
  1440px leaves a 1032px canvas, a 12px gap, and a 384px card starting 72px
  below the top edge. The camera fits the visible neighborhood in its own canvas.
- The phone header keeps the wordmark, counts and account menu. An ochre dot
  flags a pending request and the menu gives its count. The bottom bar provides
  Map, Search, Add, Filters and You. The bars step aside for sheets and dialogs.
- A phone profile uses the lower 68% of the screen. The graph fits the selected
  neighborhood into the upper 32%. Long sheets scroll between their title and
  footer. The batch connections editor uses the full phone screen.
- The welcome dialog and preview links now share one post-hydration decision.
  A first-time visitor can open a specific person, panel or map key directly.

### Architecture and changed files

| Area | Files and responsibilities |
|---|---|
| Routes and theme | `src/app/{page,layout}.tsx`, `graph/page.tsx`, `globals.css`, and `src/lib/theme.ts` define entry points, fonts, paper surfaces and canvas colors. |
| Shell | `src/components/shell/` contains AppShell, TopBar, MobileNav, SearchBox, MapControls and MapOverlays. These replace GraphExplorer. `src/lib/explorer-state.ts` handles selection, focus and the single panel and dialog slots. |
| Graph and filtering | `src/components/graph/{GraphCanvas,GraphView}.tsx` load and draw the canvas. `src/lib/selectors.ts` supplies filter chips and visible data. |
| Surfaces | `src/components/panels/` holds PanelSheet, InspectPanel, EdgeInspector, ManagePanel, FilterSheet, ConnectionsEditor and StrengthPicker. `dialogs/` holds MapKey, Welcome, ClosenessDialog and ConfirmDialog. `ui/` supplies Modal, Menu, buttons, Avatar and icons. |
| Account and preview | `src/components/auth/` and `src/app/claim/[token]/ClaimProfile.tsx` share the account-page layout. `src/app/preview/` supplies synthetic graph data through the context exported by `src/lib/GraphStore.tsx`. |
| Tests | `src/lib/explorer-state.test.ts` exercises transitions and `selectors.test.ts` covers the filter behavior. |

### Verification and limits

- All 190 tests in 15 files passed, including graph visibility, authorization,
  perspective privacy and neutral third-party line strength. ESLint, TypeScript
  and the Next.js 16 production build passed. An HTTP GET to the built app
  returned 404 for `/preview`.
- Chrome screenshots used 1440×900 and touch-emulated 390×844 at 2× pixel
  density, with a separate 360px header check. Reviewed sign-in, claim ready
  and unavailable, map, search, account menu, the viewer, another member, an
  inbound request, a placeholder, add steps, filters, connections, profile
  editing, deletion confirmation, map key, welcome, closeness and the edge
  inspector. On the phone, the removal toast cleared the bottom bar by 31px.
- Inspection covered real components on fixture data. Claim screens used
  browser-intercepted invitation responses. No account was created or deleted.
  A source scan found white button text only on accent fills. Graph link forces
  use one neutral distance and strength. Only the viewer’s own perspective
  contributes a closeness value to rendering.
- Dense neighborhoods still require zoom or search on a phone. Nearby nodes
  share limited hit space, and the hit radius shrinks to avoid stealing taps.
  Native iOS keyboard and safe-area behavior and layouts at several thousand
  nodes remain unverified.

### Phase 2B handoff

Use the preview links for visual comparisons. The fixtures include `me`, `leo`,
`hana` (incoming request) and `jo` (placeholder). Open
`/preview?network=large` for a denser network of 57 people. The existing add entry points
and profile-based request actions are available for the next interaction-design
pass. Reuse the reducer, shared sheets and account-specific graph projection
when implementing a unified add flow or inbox. Relating and discovery remain
later roadmap work.

## 0d. Phase 2B — core relationship interactions, 2026-11-20

### Recording a connection

Add opens a search of people visible to the signed-in member. Choose a person
or create a private unclaimed entry, then choose **I know them directly**.
That explicit acknowledgment records a one-sided connection. Opening a profile,
finding the same club or seeing a shared neighbor creates no relationship.
The form explains who can see the request. A private entry can be invited
after saving, and two people with the same name can have separate entries.

The graph, profiles, search and the member's connection list use the same
editor. Optional private details open on demand during creation and are
expanded for editing. A member can set or clear closeness and select Family
or Partner. The editor initializes from `relationship.mine`. Two people can
acknowledge the same connection and give entirely different answers.

### Requests, profiles and search

- An ochre request count opens the inbox on desktop and phone. The account
  menu also opens it when the count is zero. Each incoming row names the
  sender, opens their profile, and lets the recipient acknowledge or decline.
  An acknowledgment needs no rating. A decline deletes the pending request,
  and the sender can ask again. We kept this behavior because a persistent
  refusal would require a decision on duration and how to reverse it.
- Profiles distinguish incoming, outgoing, mutual and unrecorded connections.
  They show the viewer's own details and relevant visible neighbors. Withdraw
  and remove actions explain the effect before saving. Removing a mutual
  connection deletes the line and its associated details for both people.
- Search shows visible profile context to distinguish names and supports
  keyboard selection. Opening a result focuses its node. Closing it returns
  to the previous panel, neighborhood and filters. A search with no matches
  offers to start a private entry with the typed name.
- Empty states offer the first direct connection or show incoming requests.
  The phone inbox fits short lists and scrolls when it needs more space.
  Paper, ink, ochre request indicators and the Phase 2A panel layout carry
  through the new surfaces.

### Implementation

`ContributionDialog` replaces the separate closeness form and strength picker.
`ManagePanel` selects a person and `ConnectionsEditor` contains the member's
connections and inbox. `AppShell` and `explorer-state.ts` coordinate search,
graph focus and return navigation. `contribution.ts`, `GraphStore` and
`GraphApiRepository` share one mutation interface. The app updates the map
after the server accepts a contribution. A failed write leaves feedback in
the form. Other members receive updates on the existing 15-second poll.

`graph-actions.ts` writes optional closeness and validated kinds on the
reporter's own perspective in the same transaction as a new tie or private
entry. Decline and withdraw require a still-pending tie at deletion time,
protecting a connection acknowledged while the form was open. Phase 2B
required no schema migration, dependency update or change to graph visibility.

### Verification

| Evidence | What passed |
|---|---|
| Two signed-in Chrome sessions, production build, existing Supabase database | Used a fresh synthetic originator entry and its operator-issued invitation. A claimed the entry, created an unrated private person and invited B. B claimed it in a second session, saw A in the inbox and acknowledged without a rating. Both API responses showed a mutual connection. |
| Private edits and search | A saved closeness 5 and Family. B saved 2 and Partner. Each graph response contained only its viewer's assessment. B cleared closeness and A retained theirs. An additional unclaimed entry created by A was absent from B's graph response and search. |
| Changes across sessions and errors | After removal, A found B and proposed the connection again. B declined, the tie disappeared, and A's stale edit returned HTTP 403 with inline feedback. A could propose again. An already-open inbox received the request on the normal polling cycle. Both temporary accounts were deleted through the account API and cleanup was verified in the database. |
| Fixture browser review | Reviewed 1440×900 desktop and touch-emulated 390×844 phone. Exercised inbox/profile return, private editing, empty states, keyboard search, creation from no results and two distinct people with the same name. Both sizes passed the horizontal-overflow and browser page-error checks. |
| Automated checks | `npm test` passed all 193 tests in 15 files. ESLint, TypeScript, the Next.js production build and `git diff --check` passed. The suite covers third-party visibility and neutral shared line strength. Live browser checks used two accounts. |

The screenshots use fixture identities. Compare the phone profile
[before Phase 2B](screenshots/phase-2b/before-profile-phone.png) and
[after Phase 2B](screenshots/phase-2b/profile-phone.png). See also the
[desktop inbox](screenshots/phase-2b/inbox-desktop.png),
[private editor on a phone](screenshots/phase-2b/private-details-phone.png)
and [same-name search results](screenshots/phase-2b/same-name-phone.png).

### Phase 2C handoff

Measure dense neighborhoods on a phone, especially node hit targets, fit and
reheating during polling. Check the software keyboard and safe areas on a
physical iPhone. Search restores the logical exploration state. Exact manual
pan and zoom restoration is a remaining camera interaction to evaluate.
Invitation links still rely on whoever holds the bearer token to claim the
intended identity, as documented in §0b. Third-party observations remain disabled.

## 0e. Phase 2C — graph interaction and stability, 2026-11-20

### What changed and why

- **Polling moved settled nodes.** In the Phase 2B browser baseline, a
  100-person fixture settled at 150 engine ticks. An identical second graph
  response brought the count to 300, and the viewer moved 29.66 graph units
  horizontally. The shell created a new graph object on every response. The
  library reheated itself when it received that object, and the canvas also
  explicitly reheated it. The store now skips identical JSON projections.
  The simulation also recognizes unchanged node IDs and link endpoints,
  independently of request order, names, confirmation, colors and private ratings.
- **Entering and leaving a neighborhood.** Entry and Find me frame the member
  and their visible one-hop ties, including a single node for an isolated
  viewer. A labeled ring identifies the viewer. Show everyone opens the wider
  map. Selecting a person opens their profile in the available canvas space.
  Closing a search exploration restores the saved graph-space center, zoom,
  filters and previous surface. A manual pan or zoom takes precedence over
  automatic resize and settle framing.
- **Reset view and Reorganize layout.** Reset view fits the visible nodes at
  their current coordinates. Reorganize layout in the account menu starts a
  fresh simulation of the current topology. A structural edit seeds a new
  person near an existing endpoint, releases the changed endpoints and holds
  unrelated people at their previous coordinates. Dragging a person allows
  their neighbors to settle around them. Node color remains a profile
  attribute display choice. Layout uses visible ties and neutral link forces.
- **Touch and readability.** The previous phone profile backdrop covered the
  entire map. Its exposed canvas now accepts gestures while the sheet is open.
  The zoom buttons offer a single-finger alternative to pinching. Neighborhood
  labels give the viewer, selection and hover priority. Ordinary labels share
  screen space without stacking. Initials disappear when a dot is too small
  to read. Reduced motion limits visible simulation ticks and camera navigation
  applies immediately.
- **Responsibilities.** `graph-layout.ts` compares topology, anchors landmarks
  and builds the local grid for pointer hit regions. `GraphView` draws the
  viewer's authorized projection and resolves taps. `useMapCamera` handles
  framing and restoration. The explorer reducer owns navigation history.
  Filters operate on drawing visibility, so a search outside a filter keeps
  the previous layout. The profile's existing neighbor and candidate lookups
  use a one-pass adjacency index instead of rebuilding neighbor lists for
  every candidate. All shared lines continue to use neutral layout forces.

### Browser scale measurements

Chrome on this development machine, 1440×900. Each fixture contained local
groups, bridges and an isolated person. Larger fixtures also had disconnected
groups. Each cell shows **sparse / dense**. Measurements are single runs with
a warm development server and mocked graph/session responses through the
regular store. First tick is measured from the graph response end and includes
client initialization. Zoom is the 95th-percentile animation-frame interval
across 30 wheel-input frames on the whole map. Selection is the time from a
keyboard Enter to the next frame with the isolated person's profile present.

| People | Ties | First tick (ms) | Zoom p95 (ms) | Selection (ms) |
|---:|---:|---:|---:|---:|
| 15 | 16 / 22 | 62 / 63 | 18 / 18 | 29 / 25 |
| 100 | 102 / 597 | 58 / 62 | 18 / 18 | 33 / 27 |
| 200 | 206 / 1,201 | 71 / 81 | 17 / 19 | 29 / 30 |
| 500 | 517 / 3,012 | 96 / 105 | 18 / 18 | 31 / 21 |
| 2,000 | 2,074 / 12,069 | 144 / 146 | 17 / 18 | 25 / 25 |

The entire dense map is useful as an overview. Picking an individual in the
tightest groups still calls for zoom, a neighborhood view or name search.
These timings exclude database query latency, cold production startup and
physical-phone GPU or memory costs.

### Verification and remaining limits

- **Camera and gestures.** Chrome exercised desktop 1440×900 and touch-emulated
  360×740 and 390×844 on the 200-person, 1,201-tie fixture. Verified viewer
  framing, show everyone, selecting a crowded dot, pinch, pan, dragging,
  one-finger zoom controls, reset and reorganization. Panning the visible map
  above a phone profile kept the sheet open. An early pan at tick 11 survived
  the end of the initial simulation. Closing search restored world center and
  zoom to within 0.00001 units, including a search that temporarily cleared
  an active filter and returned to the previous filter panel.
- **Updates.** A natural 15-second poll of the same 100-person graph produced
  zero additional ticks and identical node coordinates and camera. Separate
  updates to rating, kind, acknowledgment, color and filters produced zero
  additional ticks. Adding a person and tie, then deleting the tie, updated
  the graph while preserving the camera and a distant landmark. The isolated
  viewer had an add action and the reduced-motion run used one visible tick.
  The quick-tap check initially missed a dot after refocusing on both phone
  and desktop. Resolving the pointer against current coordinates fixed both.
- **Social and privacy regressions.** The existing desktop and phone fixture
  scenarios passed for requests, private details, context search, same-name
  results and new entries. All 200 unit and route tests in 16 files passed,
  including authorization, projection privacy, neutral shared line strength
  and seven new graph/navigation regressions. ESLint, TypeScript, the default
  Turbopack production build, the webpack production build and the diff check
  passed. The default build succeeded with a fresh build cache after its CSS
  helper had encountered a sandbox port-binding error.
- **Evidence boundary.** This phase exercised the real client with synthetic
  graph responses and the in-memory preview. It made no server, schema or auth
  changes and performed no live account writes. The two-account database-backed
  evidence is in §0d. No synthetic graph was inserted into Supabase.
- **Device follow-up.** Physical iOS keyboard and safe-area behavior remain
  unverified. On an iPhone, pan and pinch, open Search, pick someone, then
  close the sheet. Check that the keyboard retracts, the home indicator clears
  the buttons, and the same area of the map returns. The 2,000-person run
  measured desktop Chrome. Dense phone gesture testing reached 200 people.

Fixture screenshots show the [200-person overview](screenshots/phase-2c/desktop-overview.png),
[viewer neighborhood on a phone](screenshots/phase-2c/mobile-neighborhood.png)
and [interactive map above a profile](screenshots/phase-2c/mobile-profile.png).

### Next phase

Compute mutual neighbors and shortest paths from the signed-in member's
server-authorized projection. For shared paths, build adjacency from mutually
acknowledged ties, intersect the two endpoint neighbor sets for mutuals, and
use bounded breadth-first search for an unweighted path. Return ordered node
and edge IDs to a rendering overlay. Emphasizing those IDs should leave the
simulation and camera intact until the member explicitly frames the result.
Test disconnection, cycles, multiple equal-length paths and two viewers with
different visibility before adding discovery UI. Third-party observations,
private assessments and shared contexts supply no path edges.

## 0f. Phase 3A — mutual friends and connection paths, 2026-11-21

### Exploring a connection

Choose **How are we connected?** on another person's profile. Circle frames
the shortest confirmed path from you, highlights its people and ties in
vermilion, and lists the names in order. Select a name or a highlighted dot
to open that profile. **Back to connection** returns to the same route.
**Next path** cycles through up to three equally short routes. The mutual
friends tab highlights both ties through each friend, even when you and the
destination already know one another directly.

The desktop card sits beside the map. The phone sheet reserves 44% of the
viewport for the interactive canvas. During review, the first version put
the connecting person's name below the fold on a 390px phone. The revised
sheet puts the ordered names above the explanation and keeps the route
switcher in its footer. A person who uses a keyboard can follow the same
route through the list. Closing the path returns focus to the profile action.
[Desktop path](screenshots/phase-3a/path-1440.png) ·
[Phone path](screenshots/phase-3a/path-390.png) ·
[Phone mutual friends](screenshots/phase-3a/mutuals-390.png)

### Trust and implementation

- The existing authenticated graph response is the only source. The server
  applies person and tie visibility before the browser receives any rows.
  `src/lib/connection-paths.ts` indexes joined people and mutually
  acknowledged ties with both endpoints in that projection. A pending report
  can still appear in its participant's profile. It cannot supply a path or
  a mutual friend. The index reads no observations, profile attributes,
  ratings, or relationship kinds. No path endpoint or migration was needed.
- A mutual friend belongs to the intersection of the two confirmed neighbor
  sets. Existing mutual counts used in profile sorting and suggestion text
  now follow the same rule. An unclaimed entry, isolated person, or
  disconnected destination gets the explanation **No confirmed path is
  visible to you**.
- Breadth-first search from the destination assigns distances. An iterative
  walk follows neighbors one step closer until it reaches the destination.
  Stable person-ID ordering resolves ties, and duplicate edges between a pair
  use one canonical edge ID. Enumeration stops when a fourth route establishes
  that more exist. Longer paths and private assessments do not affect the
  three choices.
- `ConnectionPathPanel`, the explorer reducer, `GraphView`, and
  `useMapCamera` share the existing panel, selection, and camera lifecycle.
  The overlay draws at the simulation's current coordinates. Map filters can
  temporarily admit a route member, with a note in the panel. Back restores
  the previous filters, panel, center, and zoom, including after a second
  destination search. The active route is derived from the latest authorized
  data. A lost tie replaces or clears it when the update arrives. A lost
  destination closes its exploration. Remote changes have the existing
  15-second polling cadence.

### Measurements

Each cell shows sparse / dense. The algorithm times are local Node medians of
batched calls on deterministic synthetic graphs. The last column is one
desktop Chrome run per fixture with a warm development server. It measures
from activating the profile action to the next animation frame after the
highlight became available. It excludes network and database latency.

| People | Confirmed ties | Index build (ms) | Shortest paths, varying destination (ms) | Open and frame path (ms) |
|---:|---:|---:|---:|---:|
| 15 | 16 / 26 | 0.010 / 0.008 | 0.003 / 0.003 | 21 / 22 |
| 100 | 104 / 488 | 0.044 / 0.080 | 0.002 / 0.010 | 20 / 20 |
| 200 | 211 / 988 | 0.032 / 0.139 | 0.002 / 0.004 | 23 / 19 |
| 500 | 529 / 2,513 | 0.080 / 0.373 | 0.003 / 0.007 | 30 / 23 |
| 2,000 | 2,123 / 10,115 | 0.318 / 1.495 | 0.006 / 0.018 | 25 / 28 |

Indexed mutual lookup measured under 0.001 ms for the sampled pair at each
scale. Exhausting the connected component for an unreachable viewer took
0.170 ms on the largest dense fixture. At every size, the browser check
found all route nodes inside the canvas and no additional simulation ticks
from opening the route.

### Verification and limits

- All **211 tests in 17 files** passed, including the existing authorization
  and projection regressions. New tests cover direct and multi-person routes,
  deterministic alternatives, cycles, duplicates, self, disconnected and
  unclaimed people, a 2,000-person chain, private data independence, two
  viewers' visibility projections, invalidated highlights, and nested
  navigation and camera restoration. Lint, TypeScript, the default Next.js
  production build, and the diff check passed.
- Chrome at 1440×900 and touch-emulated 390×844 and 360×740 exercised search,
  alternate routes, mutuals, selecting an intermediate on the canvas and by
  name, and returning. Saved camera values were compared to within 0.00001
  and settled node coordinates stayed fixed. Synthetic refreshes withdrew
  a route, withdrew its alternative, restored a confirmed tie, and removed
  the destination. The displayed paths, counts, and highlights followed
  those changes. The preview inbox also acknowledged a request and the
  resulting direct path was immediately available.
- Browser evidence used synthetic responses through the regular client and
  the in-memory preview. Phase 3A did not change authentication or database
  access. The two-account database-backed checks are recorded in §0d.
  Physical iPhone behavior and large-network performance on phone hardware
  remain unverified.

### Next phase

For overlapping circles, first decide which group memberships a member may
discover. Use the authorized graph overlay for exploration and keep shared
membership distinct from a confirmed personal relationship. Test a member
with limited visibility before exposing overlap counts or group labels.

## 1. Verified current state

### 1.1 Stack [V]
- Next.js 16 App Router, React 19, TypeScript, Tailwind 4. No middleware/proxy file.
- Prisma 7 with `@prisma/adapter-pg` against Supabase Postgres. Prisma
  migrations are the only schema path.
- Graph: `react-force-graph-2d` 1.29 (canvas, d3-force).
- Vitest + jsdom. Testing Library is installed but no component test exists.
- No CI, no e2e, no error reporting, no analytics.

### 1.2 How Supabase is used [V]
- **Only as hosted Postgres.** There is no `supabase-js` client, no Supabase
  Auth, no Realtime subscription, no Storage. Commit `f3a8294` removed the
  client. `.env.local` still defines two unused `NEXT_PUBLIC_SUPABASE_*` keys.
- The server connects with a privileged Postgres role, which bypasses RLS.
- RLS is enabled on all four tables with **no policies**, and all grants are
  revoked from `anon` and `authenticated`. Net effect: deny-all to browser
  roles. All authorization lives in the Next.js route handlers.
- Migration 1 added `people` and `relationships` to the `supabase_realtime`
  publication; nothing consumes it.

### 1.3 Data model [V]
- `people`: id, name, claimed, hashed claim token + expiry, major, year,
  residence, hometown, clubs `text[]`.
- `relationships`: undirected pair (unique on `LEAST/GREATEST`), **one**
  `category` 1–5, `proposed_by_person_id`, `confirmed` boolean.
- `accounts`: username, scrypt hash, failed-login counter, lockout.
- `sessions`: hashed token, 30-day expiry.

### 1.4 Auth [V]
- Invite-only. A member with a tie to an unclaimed person mints a 7-day link;
  the invitee sets name, username, 12+ char password.
- Sessions: random 256-bit token, SHA-256 stored, `HttpOnly`,
  `SameSite=Strict`, `Secure` in production.
- Mutations require a same-origin `Origin` header.
- Lockout: 5 failures → 15 minutes, per account.
- No password change, no reset, no session list, no expired-session cleanup.

### 1.5 API [V]
- `GET /api/graph` returns **every** person and relationship to any member.
- `POST /api/graph` multiplexes seven actions. Server checks: profile edits
  only for self; relationship writes only when the caller is an endpoint;
  confirmation only by the non-proposer.
- Client: `GraphStore` applies optimistic updates, reloads on failure, and
  polls the full graph plus the session every 15 seconds.

### 1.6 UI [V from code]
- Routes: `/` sign-in, `/claim/[token]`, `/graph`.
- `/graph`: full-screen canvas, header (search, filters, add), mobile bottom
  bar, side panels / bottom sheets for profile, edge, add-connection,
  connections editor, filters, legend, welcome.
- Mobile has had real attention: safe areas, 44 px targets, tap-area
  de-overlap, keyboard viewport handling, view-preserving reframing.

### 1.7 Dead or contradictory code [V]
- `src/lib/identity.ts` (localStorage identity) — only its test imports it.
- `claimPerson`, `makeClaimToken`, client `addPerson` → server always 403.
- `claimToken: ""` is still sent for every person.
- The `?person=&onboarding=1` deep link in `GraphExplorer` is never produced;
  `ClaimProfile` pushes plain `/graph`.
- "Claim your profile" buttons, `ClaimInfo`, and the unclaimed branch of
  `Welcome` are unreachable: `/graph` requires a session.
- README's testing note and `supabase-setup.md` describe a migration rollout
  whose completion state is not recorded anywhere.

## 2. Journey evaluation

| # | Journey | State | Notes |
|---|---|---|---|
| 1 | First open | Works, thin **[V]** | A sign-in card. No explanation of what Circle is, no preview, no way to ask for access. |
| 2 | Sign up / in | Works **[C]** | Claim form is sound. No recovery if the password is lost. Errors are generic. |
| 3 | Find yourself | **Incomplete [C]** | After claiming you land on the whole graph under a generic welcome modal. Nothing centers on you; there is no "me" control. The code intended to do this is dead (§1.7). |
| 4 | Add / edit a tie | Works, confusing **[C]** | Three overlapping entry points (Add panel, "Connect on the map", Connections editor). The picker asks "How well do *they* know each other?" about your own tie. In connect mode, tapping your own edge deletes it immediately with no confirm or undo. |
| 5 | Explore someone | Partial **[C]** | Tap → one-hop focus + profile sheet. No "how am I connected to them", no mutuals with *me* highlighted. "People you might know" is computed for the viewed person, not the viewer. |
| 6 | Search | Partial **[C]** | Name type-ahead only. Contexts are reachable only through separate filter dropdowns. |
| 7 | Navigate | Works **[C]** | Pan, zoom, drag, fit, focus. Labels hide below zoom 1.1 past 12 nodes. No community structure beyond a weak same-color pull. |
| 8 | Return later | **Missing [V]** | No inbox, no badge, no activity, no "new since". A pending request is found only by opening your own profile and expanding that row's chevron. |

## 3. Critique — highest-impact problems

### 3.1 Data model contradicts the product (P3, P4, P5)
1. **FIXED (§0b).** **One shared closeness per tie.** Either endpoint can overwrite it at any
   time, including after confirmation, with no re-confirmation and no history.
   Closeness is neither directional nor private; every member receives every
   category for every tie.
2. **FIXED (§0a).** **Unconfirmed proposals are published to everyone** as dashed edges. A tie
   the other person never agreed to is visible network-wide.
3. **Contexts are free-text strings.** "CS", "Computer Science", and "SCS"
   are three majors. There is no context entity, so no overlap views and no
   reliable discovery.
4. **FIXED (§0b).** **Context leaks into tie strength.** `computeStrength` boosts an edge by
   up to 30% for shared attributes and mutuals, then draws that as thickness
   and reports it as a percentage. This blends exactly the things P4 says are
   distinct, and the result depends on the active filter.
5. **No third-party observations**, no decline state, no audit trail.

### 3.2 Privacy and authorization
6. **FIXED (§0a).** **Placeholder takeover [C].** Any member can propose a tie to any
   unclaimed person, which then entitles them to mint that person's
   invitation — and minting silently invalidates the link the original inviter
   sent. The holder of the link becomes that person. Nothing ties an
   invitation to the member who knows the invitee.
7. **FIXED (§0a)** — now only to members connected to them. **Names of non-members are shown to all members** with no say from the
   person named.
8. **PARTLY ADDRESSED (§0b)** — password required, orphans cleaned. **Delete profile** hard-deletes the row and cascades every tie, with no
   grace period; placeholders that only that member named are left orphaned
   (the cleanup in `deleteRelationship` does not run on this path).
9. **Whole-graph disclosure.** One compromised account exfiltrates everything
   in one request.
10. Smaller: lockout lets anyone who knows a username lock that account out;
    no IP throttling; login timing and the claim error reveal whether a
    username exists; no CSP or other security headers; every server error is
    returned as 409 "Could not save", hiding real faults; sessions never
    purge.

### 3.3 The graph is a viewer, not a navigator (P1, P6)
11. No ego-centric entry, no path-finding, no community detection, no overlap
    view. The questions Circle exists to answer are not askable.
12. Recommendations are a side list on a profile sheet, computed for the
    wrong person, with no action attached.
13. **FIXED (§0b).** Visual encoding spends its strongest channels (thickness, distance) on a
    value that should be private.

### 3.4 Collaboration and retention (P2, P8)
14. "Shared" means "everyone polls the same table". No attribution, no
    notification, no awareness of others' changes.
15. Confirmation — the core consent loop — is buried three taps deep.
16. Nothing gives a reason to come back.

### 3.5 Performance and maintainability
17. **The simulation is reheated on every poll [C].** Each 15 s reload
    creates new `data`, which rebuilds force data, which triggers
    `d3ReheatSimulation()`. Expect a visible twitch every 15 seconds even when
    nothing changed.
18. **Quadratic hot paths.** `computeStrength` scans all people and all
    relationships per edge (O(E²)); `rankCandidatesFor` rebuilds neighbor sets
    per person; pointer-area painting runs `nearestDistance` over all nodes
    per node per frame. Fine at 50 people, painful near 1,000.
19. Full-table polling: two requests per client per 15 s, no ETag, no delta.
20. `GraphExplorer.tsx` is 1,056 lines holding ~20 pieces of UI state;
    `POST /api/graph` is one 70-line if-chain with hand-rolled validation.
21. No tests on anything that touches auth, the API, or the database.

### 3.6 Visual design
22. One dark slate/indigo theme assembled from ad-hoc Tailwind classes; no
    tokens, no shared primitives beyond `PanelSheet`/`ConfirmDialog`.
    Competent, generic, and inconsistent in small ways (button heights, three
    dialog implementations). It reads as a tool, not a consumer product.

### 3.7 What is good and should be kept
- Pure, tested domain layer (`store-core`, `graph`, `selectors`, `graph-view`).
- Session and invitation token handling.
- Server-side endpoint checks; deny-all RLS as defense in depth.
- Mobile canvas ergonomics.

## 4. Technical decisions

| # | Decision | Rationale |
|---|---|---|
| D1 | Keep Supabase Postgres + Prisma + server-mediated access. Do not adopt Supabase Auth or browser-side `supabase-js` now. | Existing accounts are username-only scrypt hashes; moving them is a migration with user-visible risk and no user benefit. Private assessments are easier to guarantee when only the server reads tables. |
| D2 | Keep RLS deny-all for browser roles; add the same to every new table. | Defense in depth if a publishable key is ever reintroduced. |
| D3 | All schema changes additive: new tables/columns, backfill, dual-read, then stop writing the old column. Never drop in the same release. | Constraint: preserve data and working behavior. |
| D4 | Keep `react-force-graph-2d`. | The problems found are in how it is fed (reheats, O(E²) inputs), not in the library. Revisit only if a measured target (e.g. 60 fps at 3,000 nodes on a mid phone) fails after fixes. |
| D5 | Polling stays until an events table exists; then poll a cheap `since` cursor. Supabase Realtime is optional later and must not carry private rows. | Smallest change that fixes cost and enables "what's new". |
| D6 | ~~A separate Supabase project is a prerequisite.~~ **Superseded 2026-11-16:** develop against the existing database; no active users. Take `npm run backup:db` before each migration. | Owner decision: velocity over infrastructure. Revisit before real users join. |
| D7 | Visibility and invitation rules live in one pure module (`src/lib/visibility.ts`) that route handlers call. | Testable without a database; the relationship overhaul extends it rather than scattering checks. |
| D9 | A tie and each person's view of it are separate rows (`relationships`, `relationship_perspectives`), not columns on one row. | Makes "Alice cannot write Bob's value" structural, and lets each side gain fields (kinds, notes) without touching the other. |
| D10 | Acknowledgment = having a perspective row; closeness on it is optional. | Keeps "we know each other" separate from "how close", with no extra state to keep in sync. |
| D11 | Third-party observations are their own table keyed on the pair, with no closeness or kind column. | They cannot overwrite first-person data even by mistake, and a sensitive claim has nowhere to be stored. |
| D12 | Shared edges are neutral in layout and appearance; only a viewer's own ties use their own closeness. | Anything derived from private ratings and shown to others would leak them. |
| D13 | The old shared closeness is kept only where its author is unknown, and is never promoted to anyone's rating. | Preserves history without putting words in anyone's mouth. |
| D8 | Every public table is deny-all to browser roles, enforced for existing and future tables. | Out-of-band tables were found exposed. |

## 5. Roadmap

Each phase lists: current → changes → benefit → affected → depends → risks → acceptance.

### Phase 0 — Safety net (prerequisite) — **DONE in reduced form, see §0a**
Separate project and CI were dropped by owner decision. Done: migration
compatibility check, backup command, two security fixes, table lock-down.
Original plan kept below for reference.
- **Current:** local env targets the live DB; no CI; migration state of
  production unrecorded; no backup procedure exercised.
- **Changes:** create a dev/test Supabase project; point `.env.local` at it;
  record which migrations production has; take and test-restore a backup;
  add CI (lint, typecheck, unit); remove unused `NEXT_PUBLIC_SUPABASE_*` keys.
- **Benefit:** none visible; makes everything after it safe.
- **Affected:** env files, `docs/supabase-setup.md`, new CI workflow.
- **Depends:** owner access to Supabase and hosting.
- **Risks:** none technical; needs the owner's time.
- **Acceptance:** `npm run verify:db` passes against the test project; a
  restore of the production backup into a scratch project succeeds; CI green
  on a PR.

### Phase 1 — Relationship-model foundation
- **Current:** §1.3, problems 1–5, 6, 8.
- **Changes (all additive):**
  - `relationship_assessments(relationship_id, assessor_person_id, category,
    updated_at)`, unique per pair. Backfill: existing `category` → the
    proposer's assessment; for confirmed ties also the other endpoint's.
  - `relationships.status` (`proposed|confirmed|declined`), `confirmed_at`,
    `declined_at`; backfilled from `confirmed`. Keep `confirmed` and
    `category` written in parallel for one release.
  - `contexts(id, kind, name, normalized_name unique per kind)` and
    `person_contexts`; backfill from the five attribute columns, which stay.
  - `relationship_observations(subject_a, subject_b, observer, created_at,
    status)`.
  - `graph_events(id, actor, type, subject ids, created_at)`.
  - `people.created_by_person_id` (**done in Phase 0**); `invitations` table (one row per inviter ×
    invitee) replacing the single `claim_token` slot.
  - Split `/api/graph` POST into small typed handlers with one validation
    helper; `GET` returns only what the viewer may see (own assessments,
    confirmed ties, proposals the viewer is party to).
  - Soft-delete for profiles with orphan cleanup.
- **Benefit:** closeness becomes private and one-sided; unagreed ties stop
  being published; fixes placeholder takeover.
- **Affected:** `prisma/schema.prisma`, new migrations, `src/app/api/**`,
  `src/lib/types.ts`, `store-core.ts`, `GraphStore.tsx`,
  `GraphApiRepository.ts`, `strength.ts`.
- **Depends:** Phase 0.
- **Risks:** backfill guesses the second endpoint's closeness; the graph
  visibly loses dashed edges and per-edge thickness for other people's ties,
  which changes how the map looks; product decisions R12/R15 must be made
  first.
- **Acceptance:** migration applies and rolls forward on a production clone
  with row counts unchanged; an API test proves member C never receives A's
  or B's assessment, nor an A–B proposal; A changing closeness leaves B's
  untouched; a member not tied to a placeholder cannot invite it; a second
  inviter does not invalidate the first link.

### Phase 2 — Design system and application shell
- **Current:** §3.6; `GraphExplorer` monolith.
- **Changes:** design tokens (color, type, spacing, radius, motion) in
  `globals.css` theme; primitives (Button, Sheet, Dialog, Field, Chip, Toast,
  Avatar); split `GraphExplorer` into shell + a reducer for surface state;
  a real first-open page; delete dead code from §1.7.
- **Benefit:** consistent, faster to change, feels like a product.
- **Affected:** `src/app/globals.css`, `src/components/**`, `src/app/page.tsx`,
  `layout.tsx`.
- **Depends:** none hard; do after Phase 1 so new surfaces use new data.
- **Risks:** regressions in mobile behavior that was tuned by hand — port the
  existing `graph-view`/`keyboard-viewport` logic unchanged.
- **Acceptance:** no component uses a raw hex or ad-hoc dialog; `GraphExplorer`
  under ~300 lines; keyboard and screen-reader pass on every dialog; mobile
  screenshots at 375 px and 768 px reviewed.

### Phase 3 — Social graph experience
- **Current:** §3.3, items 17–18.
- **Changes:** open on *me* and my neighborhood; persistent "me" control;
  "how am I connected" (BFS over confirmed ties, top paths drawn); encode
  only public facts on edges, my own closeness on my edges; context lens
  (color/group/hull by a chosen context); stop reheating when topology is
  unchanged; precompute adjacency once per data change; spatial index for
  hit areas.
- **Benefit:** the graph answers the questions people actually have.
- **Affected:** `GraphView.tsx`, `graph.ts`, `graph-view.ts`, `strength.ts`,
  `selectors.ts`, new `paths.ts`.
- **Depends:** Phase 1 (visibility rules), Phase 2 (shell).
- **Risks:** layout quality with weaker edge weights; path display revealing
  ties — use confirmed ties only.
- **Acceptance:** first paint after sign-in is centered on the viewer; any
  reachable person shows a path in < 100 ms at 2,000 nodes; no simulation
  restart on an unchanged poll (assert in a test); 50+ fps while panning
  2,000 nodes / 6,000 edges on a mid-range phone.

### Phase 4 — First-person contributions and mutual confirmation
- **Current:** journeys 4 and 8; items 15.
- **Changes:** one add flow ("Add someone you know": search → existing or new
  placeholder → my closeness → send); requests inbox with badge, accept /
  decline; decline is private; undo instead of instant delete; per-inviter
  invitation with share sheet.
- **Benefit:** the consent loop becomes the obvious thing to do.
- **Affected:** `ManagePanel`, `ConnectionsEditor`, `EdgeInspector`,
  `InspectPanel`, connect mode in `GraphExplorer`, `/api/invite`, new
  `/api/requests`.
- **Depends:** Phases 1–2.
- **Risks:** removing connect mode may annoy the few current users — keep
  tap-to-add from a profile.
- **Acceptance:** a new member can add a first tie in ≤ 3 taps from landing;
  a recipient sees a pending request within one poll without navigating;
  declined proposals are absent from every other member's API response.

### Phase 5 — Shared-network collaboration
- **Current:** item 14.
- **Changes:** observations ("I think A and B know each other") delivered to
  A and B as suggestions; attribution on events; change delivery via the
  `since` cursor with in-place merge.
- **Benefit:** friends help fill in the map without overriding anyone.
- **Affected:** new API + UI surfaces, `GraphStore.tsx`.
- **Depends:** Phases 1, 4.
- **Risks:** observations are gossip-shaped; keep them invisible to third
  parties and rate-limited.
- **Acceptance:** an observation never appears in any graph payload; both
  subjects must act for a tie to exist; observer identity shown to subjects
  only if the spec says so (**Open**).

### Phase 6 — Network-first hybrid discovery
- **Current:** item 12; name-only search.
- **Changes:** "People near you" for the viewer, ranked mutuals → distance →
  shared contexts, each with reasons and a one-tap propose; search across
  people and contexts; context pages showing members and overlap with mine.
- **Benefit:** meaningful discoveries (P6, P8).
- **Affected:** `graph.ts` ranking, `connect.ts`, `SearchBox`, new context
  routes; likely move ranking server-side.
- **Depends:** Phases 1 (contexts), 3.
- **Risks:** suggestions inferring private facts; ranking only over data the
  viewer may see.
- **Acceptance:** ranking has unit tests with fixed fixtures; no suggestion
  cites a tie or closeness the viewer could not otherwise see.

### Phase 7 — Retention and Social Navigator
- **Current:** journey 8 missing.
- **Changes:** "Since you were here" digest from `graph_events`; then
  consented introductions along a path. Push/email only after a contact
  channel exists.
- **Benefit:** reasons to return that are about real people.
- **Affected:** events API, new surfaces, `accounts.last_seen_at`.
- **Depends:** Phases 1, 4, 6, and the vision doc.
- **Risks:** scope; drifting into engagement mechanics.
- **Acceptance:** defined once the vision doc is readable.

### Phase 8 — Testing, security, QA (runs alongside every phase)
- **Current:** unit tests on pure logic only.
- **Changes:** route-handler integration tests against the test DB (authz
  matrix: self / endpoint / stranger / anonymous for every action);
  Playwright e2e for the eight journeys; IP-based throttling on login and
  claim; constant-time login path; security headers and CSP; session purge;
  password change; structured server errors and logging.
- **Affected:** new `tests/`, `next.config.ts`, `src/app/api/**`,
  `src/lib/server/**`.
- **Depends:** Phase 0.
- **Risks:** e2e flakiness on canvas — drive via search and panels, assert on
  API state.
- **Acceptance:** authz matrix 100% covered; e2e green in CI; no route returns
  a generic 409 for a non-conflict.

## 6. Priorities

**Most attention:** Phase 0, Phase 1, the inbox from Phase 4, the ego-centric
entry and reheat fix from Phase 3.

**Defer:** graph-library replacement, Supabase Auth / Realtime, observations
(Phase 5) until first-person flows are solid, notifications outside the app,
Navigator features, light theme.

## 7. Work log

| Date | Work | State |
|---|---|---|
| 2026-11-16 | Phase 1 audit; this document and the product spec | Done (uncommitted on `docs/phase-1-audit`) |
| 2026-11-17 | Phase 1: perspectives, observations (disabled), neutral shared graph, backfill, password-gated deletion, 49 route tests, `smoke:db` | Done (uncommitted, same branch) |
| 2026-11-16 | Phase 0: backup command, 2 migrations applied, visibility fix, invitation-takeover fix, 22 regression tests | Done (uncommitted, same branch) |

## 8. Remaining work and open decisions

### Next phase

Phase 2B delivered the requests inbox, unified add flow, private kinds and
closeness editing, and two-account signed-in verification. See §0d for
coverage. Phase 2C graph checks are in §0e. Phase 3A delivered confirmed
paths and mutual friends. See §0f for the overlap and community handoff.

### Product decisions still needed
1. **Leaving Circle.** Proposed: *deactivate* hides the person and all their
   ties from everyone, keeps the data, and is reversed by signing in again;
   *delete* removes the account, profile, and their own perspectives, and
   each tie they were in is removed for the other person too, leaving that
   person at most a private note that a connection existed, never a visible
   or named node. Needs confirmation before building; today's behavior is the
   password-gated hard delete.
2. **Declined requests.** Whether declining is remembered (blocking a
   re-proposal) and for how long.
3. **Showing kinds.** Proposed: a kind is visible to others only when both
   people set the same one and both opt in. Not built.
4. **Observations.** Who sees a suggestion (both subjects? with the observer
   named?), and what stops it being used to pressure or expose people.
5. **Community tables.** Confirm the "adopt at the discovery phase"
   recommendation in §0b.

### Engineering follow-ups
- Verified claiming and placeholder merging (design in §0b).
- `GET /api/graph` still loads both tables and filters in memory. Fine at this
  size; move the visibility rule into the query before the graph grows.
- Phase 2C addressed reheat-on-poll, pointer hit testing and repeated profile neighbor lookups. See §0e for measured scales and remaining limits.
- Dead code from §1.7 (`identity.ts`, `claimPerson`, unreachable claim UI).
- Vision doc still unread (401).
