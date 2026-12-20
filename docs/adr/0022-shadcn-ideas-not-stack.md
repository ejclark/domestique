# 0022 Take shadcn/ui's ideas, not its stack

- Status: accepted
- Date: 2026-12-20

## Context
A respected architect's circle recommends shadcn/ui (ui.shadcn.com). Its
stated principles: open code you own (copied in, not a package), one
composable interface, a flat-file registry and CLI for distribution,
good defaults, and "AI-ready" code and docs (llms.txt, composition trees,
an agent skill that reads project info as JSON). It is built on React,
Tailwind and Radix. Domestique is plain HTML, CSS and ES modules with no
build and no dependencies (ADR 0008) and already owns all its code, with a
parts library (ADR 0011) whose catalogue prints as JSON (ADR 0018).
Full read and mapping: `docs/absorb/shadcn-ui.md`; the reusable pattern it
led to: `docs/ai-engine.md`.

## Decision
- Don't adopt the stack. React, Tailwind and Radix each need a build and
  packages; its components are forms, menus and overlays, while ours are
  live metric displays tied to ride state, which it doesn't offer.
- Adopt six of its ideas, natively:
  1. Every design token has a declared job and its pairs (shadcn's
     surface / foreground convention): `src/tokens.js`, enforced by
     `test/parts/tokens.test.js`, `npm run parts:tokens`, gallery
     `?colours`.
  2. Composition shown, not just declared (its composition trees and
     data-slot names): `src/part-tree.js` finds what each part draws;
     catalogue `uses` / `usedIn`, `--tree`, atoms carry `data-part`.
  3. The catalogue stays the registry: one JSON source agents read first.
  4. A doc page per part, loaded on demand (its per-component docs and
     llms.txt): `npm run parts:docs` prints on demand (committed pages
     cut Dec 20 after a with/without check), static `llms.txt`.
  5. One project-context call agents run first (its `info --json`):
     `npm run info`, rules listed only with the check that enforces them.
  6. Adopt its registry format directly, with credit (open schema, MIT):
     `npm run parts:registry`, generated on demand, never committed;
     serving `r/` on the site is a later step (P-257).
- After the Dec 20 demo: accessibility as behavior (W3C APG keyboard and
  touch rules as Given/When/Then cases), one native `<dialog>` sheet, a
  states kit (empty, loading, stale, lost). Later on evidence: a shared
  registry for the owner's other apps.

## Options weighed
- Adopt shadcn/ui as-is: breaks ADR 0008; a rewrite of every screen for
  widgets we don't use.
- Web-component port of its primitives: shadow DOM fights theme tokens and
  the fake-DOM tests (as in ADR 0011).
- Ignore it: its token-pair and composition ideas fill real gaps we had.

## Consequences
A new token without a job, or a pair under its contrast, fails a test. A
cluster that draws a gauge it never declared fails a test. Six day-mode zone
fills sit under 3:1 on the white panel and are listed as known, to fix after
the Dec 20 demo. Cost: one more registry to keep in step with theme.css.
