<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/) with a scope on every commit:

```
type(scope): short, specific summary of the change
```

- **Types:** `feat` (new behavior), `fix` (bug fix), `chore` (tooling, scripts, dependencies), plus `docs`, `refactor`, `test` when one fits better.
- **Scopes:** reuse an existing one before adding a new one: `auth`, `profile`, `explorer`, `preview`, `db`, `mobile`, `privacy`, `ui`, `relationships`.
- **One area per commit.** When a change touches several areas, split it into one commit per scope instead of one mixed commit. Each commit should type-check and pass `npx vitest run` on its own.
- **Explain why in the body** for anything non-trivial: what was wrong or missing, not only what changed.
- **No `wip` commits on `main`.** Work in progress goes on a branch and is squashed before it lands.

Several agent sessions may share this working tree. Before committing, staging, or rewriting history, check for other running sessions and tell them what you are about to do.
