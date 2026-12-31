---
name: parts
description: Build with the parts library (atoms, gauges, clusters, templates, pages) and the colour tokens. Load before adding or changing a part, a gauge spec, a variant, a token or a gallery piece, or before drawing a metric on any screen. Starts from the project picture, picks an existing part by the rider question it answers, and follows the rules a check enforces.
---

# Parts

Outcome: a new or changed display fits the library on the first try and
passes its checks, without reading whole source files. Adapted from
shadcn/ui's agent skill (it reads project info first and enforces short,
checkable rules); ADR 0022, pattern in `docs/ai-engine.md`. What the owner's reactions taught every screen: `docs/screen-rules.md`.

## 1. Context first (always)
`npm run info -- --json`: parts by level, the question each answers, token
gaps, the rules and their checks. Then load only what you need:
`npm run parts:docs -- <id>` (one part's page), `npm run parts:catalog --
--tree <id>` (what it's built from), `npm run parts:tokens -- --text`.

## 2. Which part for which need
Match the rider question, not the look. In `info`'s `forNeed`, find the
part whose question is yours (e.g. "Am I making the power the coach asks
for?" is `gauge.power`). Reuse and pick a variant before you add.
- A number against a band: a gauge spec in `SPECS` (src/part-gauges.js), not new drawing code.
- One subsystem: a cluster through `ctx.slot`, slots declared.
- A picture drawn whole: a bespoke organism with its full `reads`.
- A whole screen: a page from clusters; the rider's own: a template fill.

## 3. Rules (checked by `npm test` unless marked convention)
- Read only keys you declare in `reads`; add a key to `DATA` first (contract test).
- Draw every state with words; no mark stands alone (contract test).
- Draw children only through `ctx.slot` / `ctx.atom`, matching `slots` (tree test).
- No colour values in parts; classes in parts.css on tokens, picked by job
  in src/tokens.js; a new token declares its job and pairs (tokens test, col test).
- A button comes from `action()` (src/part-action.js) and gets what its press does as a value (`does`); never write its `aria-label`,
  `aria-expanded`, `role` or `is-on` by hand (action test). One that stays pressed or holds a picture has no part yet.
- A press that is held comes from `src/kit/hold/` (`end.js`, `repeat.js`; ADR 0143) and gets what it ends or turns as a value; no other file times
  a press (`test/kit/one-home.test.js`).
- Convention: select parts in tests and CSS by `data-part` (with
  `data-variant`, `data-state`), never by position or attribute order; the
  gallery's Pick buttons also carry `data-variant`, so pair it with `data-part`.

## 4. Show and hand off
New piece starts `fidelity: 'draft'`; the gallery shows it in every mock
state. Pictures for the owner: `tools/parts/shoot.mjs` (docs/parts.md).
Screen changes the owner would notice before a demo wait for his yes.
