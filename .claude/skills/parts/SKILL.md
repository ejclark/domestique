---
name: parts
description: Build with the parts library (atoms, gauges, the plain button) and the colour tokens. Load before adding or changing a part, a gauge spec, a button or a token, or before drawing a metric on any screen. Picks an existing part by the rider question it answers, and follows the rules a check enforces.
---

# Parts

Outcome: a new or changed display fits the library on the first try and
passes its checks. What the owner's reactions taught every screen: `docs/screen-rules.md`.

## 1. Context first (always)
`docs/parts.md`: the parts, where each is drawn, how to add one. Colours:
`npm run parts:tokens -- --text`.

## 2. Which part for which need
Match the rider question, not the look (`npm run info -- --json`, `forNeed`). Reuse before you add.
A new one comes in the same change as the screen that draws it: one that no screen draws stops the release.

## 3. Rules (checked by `npm test` unless marked convention)
- Read only keys you declare in `reads` (contract test).
- Draw every state with words; no mark stands alone (contract test).
- Draw atoms only through `ctx.atom`, so a saved pick reaches them.
- No colour values in parts; classes in parts.css on tokens, picked by job
  in tools/parts/theme-tokens.ts; a new token declares its job and pairs (tokens test, col test).
- A button comes from `action()` or `actionNode()` (`src/kit/press/button.ts`; ADR 0145) and gets what its press does as a value (`does`); never write its `aria-label`,
  `aria-expanded`, `role` or `is-on` by hand (`test/lessons/kit/press.ts` prints the right text). One that stays pressed or holds a picture has no part yet.
- A press that is held comes from `src/kit/hold/` (`end.ts`, `repeat.ts`; ADR 0143) and gets what it ends or turns as a value; no other file times
  a press (`test/lessons/kit/hold.ts`).
- Convention: select parts in tests and CSS by `data-part` (with
  `data-variant`, `data-state`), never by position or attribute order.

## 4. Show and hand off
Show it on its real screen: `docs/look.md`. Screen changes the owner would
notice before a demo wait for his yes.
