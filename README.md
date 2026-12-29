# Circle

A shared, interactive map of CMU's social network. People join by invitation,
add the people they know, and confirm each other. The map is private to
invited members.

## Features

- **The map** (react-force-graph-2d): a dot for each person. Point at or select
  someone to see lines to the people they know. It opens on everyone, with you in the
  middle. Your own dot, lines, and connections are in the accent color. Pan,
  zoom, and, with a mouse, drag people around.
- **Mutual confirmation**: a connection one person reports stays dashed, and
  visible only to the two people in it, until the other confirms. Confirming
  says nothing about closeness.
- **Private closeness**: each person can say how close they are to their own
  connections (Familiar, Acquaintance, Friend, Close friend, Very close
  friend). Only they see it; it is never sent to the other person or anyone
  else, and it does not affect the shared layout. On your own map,
  their dot is bigger and your line thicker the closer you said you are.
- **Invites**: add someone who isn't on Circle and they get a dashed place on
  your map, with a one-time link that lets them join within seven days.
- **Profiles**: a name, where the two of you stand, and who they know. Tap a
  dot or a name, or search.
- **Private persistence**: Postgres is the source of truth. Authenticated
  server routes load and update the graph; the client refreshes periodically
  while it is on screen.

## Tech stack

- Next.js (App Router) + TypeScript
- Tailwind CSS
- react-force-graph-2d (d3-force physics)
- Supabase Postgres
- Prisma ORM 7 for schema migrations and deterministic seeding

## Getting started

```bash
npm install
npx prisma migrate deploy
npm run seed
npm run invite:originator -- PERSON_ID
npm run dev
```

Open the private invitation printed by the command, then choose a username
and password. See [docs/supabase-setup.md](docs/supabase-setup.md) for safe
testing with a separate database and production rollout notes.

## Working on the design

With `npm run dev` running, `/preview` opens the real map screen on made-up
people held in memory: no sign-in, no database. It is a 404 in production.

- `/preview?network=large` — 57 people; `/preview?network=new` — someone who
  has just joined
- `/preview?person=leo`, `?panel=add`, `?panel=requests` — with something open

Every color is a variable in `src/app/globals.css`. The map is a canvas, but it
reads the same ones.

## Scripts

- `npm run dev` — start the dev server
- `npm run build` — production build (runs TypeScript)
- `npm start` — serve the production build
- `npm run lint` — ESLint
- `npm test` — unit tests (Vitest)
- `npm run seed` — create the single unclaimed Hideki Aizu originator profile
  when the graph is empty; existing data is never replaced
- `npm run bootstrap:originator` — create the single unclaimed Hideki Aizu
  starting profile, but only when the people table is empty
- `npm run invite:originator -- PERSON_ID` — issue the first private invitation
- `npm run verify:db` — verify private table access and report graph counts
- `npm run backup:db` — dump every table to a local, gitignored `backups/` file
- `npm run smoke:db` — check relationship invariants and exercise the server's
  read/write paths against the real database inside a rolled-back transaction
- `EXPECTED_PEOPLE=… EXPECTED_RELATIONSHIPS=… npm run verify:db` — require a
  specific pair of counts for another deployment state

## Project structure

```
src/
  app/
    page.tsx            Sign-in page
    graph/page.tsx      The map (wraps the store provider)
    claim/[token]/      Joining from an invite link
    preview/            The map on made-up people, for design work
    api/                Sign-in, invites, and the graph
    globals.css         Colors, type, and the few shared styles
  components/
    shell/              AppShell (what is open, and where), top bar, search,
                        map controls, and the card a new member starts with
    panels/             The one panel beside the map: profiles, adding someone,
                        requests
    graph/              GraphView runs the simulation and picks who was tapped,
                        draw-map.ts paints it, useMapCamera.ts moves it
    auth/               The page around signing in and joining
    ui/                 Buttons, fields, dialog, avatars, icons
  lib/
    types.ts            Domain types + closeness levels
    GraphStore.tsx      React context + authenticated API synchronization
    explorer-state.ts   Which panel is open and what the map shows
    contribution.ts     Adding, answering, and removing connections
    connect.ts          Searching for people and suggesting them
    graph.ts            Domain -> force-graph mapping, who knows whom
    graph-layout.ts     Where people stand, kept stable as they come and go
    graph-view.ts       Dot sizes, which names fit, and framing a group
    visibility.ts       What each member may see; who may invite a placeholder
    server/             database, sessions, and graph-actions.ts (all graph
                        reads and writes, with their authorization rules)
prisma/
  schema.prisma         relational model
  migrations/           schema and private-access policies
  seed.ts               non-destructive originator bootstrap
```

## Testing note

The local `.env.local` may still point to the live database. Do not apply the
invite-only migration to it while the deployed app still uses the old schema.
Use a separate database to test the entire claim and login flow first.
