# Absorb: shadcn/ui (copy-in components, tokens, AI-ready docs)

Reference: ui.shadcn.com, recommended to the owner by a principal architect's
circle. Phase: **explore**. Dec 20, 2026. Decision: ADR 0022.
Its users are builders, not riders, so the "riders" here are the owner
(judging pictures) and the agents that build on the parts library.

## 1. Outcome
Shows: a set of React components you copy into your own code.
Achieves: a team (and its AI tools) builds consistent, accessible screens
fast, because every piece has the same shape, every colour has a named job,
and the structure is readable as data.
- **J1** When an agent adds a screen, it wants to see what a working screen is
  built from, so it composes the same way instead of guessing.
- **J2** When anyone picks a colour, they want its job and what it reads on,
  so lime still means on target and text still reads by day.
- **J3** When the owner judges a piece, he wants to walk from it to its parts
  and back, so a change to one atom shows where it lands.
Criteria: an agent answers "what is the ride screen built from?" from one
command; an undeclared token or an under-contrast pair fails a test; a
drawn screen names every part, atoms included.

## 2. Working theory of the black box
| Part | How it works | Known / guessed |
|---|---|---|
| Open code | CLI copies component source into your repo; you own and edit it | known (docs intro: "open for modification") |
| Composition | one interface for all; docs show each component as a tree | known (changelog 2026-04: agents "compose more reliably" with the tree) |
| Distribution | flat-file `registry.json` items + CLI; any framework | known (docs/registry) |
| Theming | CSS variables; each surface token pairs with a `-foreground` ink; dark mode overrides the same names | known (docs/theming) |
| AI-ready | llms.txt index (one line per component), agent skill runs `info --json` first, MCP search | known (llms.txt, docs/skills) |
| Accessibility | inherited from Radix primitives (focus, keyboard, ARIA) | known that it uses Radix; how much it adds itself: not stated |
Not stated anywhere read: how defaults were chosen or tested with people.

## 3. Map to Domestique
Already ours: we own every line (ADR 0008), the catalogue is a JSON registry
(`npm run parts:catalog`), parts carry `data-part`/`data-state`, variants are
picked per piece, day/night override the same token names. Gaps found:
token jobs lived only in CSS comments and three hand-listed contrast checks;
a gauge's atoms were never recorded; atoms were unnamed in the DOM.
Doesn't fit: React, Tailwind, Radix (build + packages); its widget set
(forms, menus, overlays) isn't what a mid-ride glance needs.

## 4. Domestique-native design (built Dec 20)
- **Colour jobs**: `src/tokens.js` declares all 47 theme tokens (job, kind,
  pairs, need); test refuses orphans either way and pairs under need, with
  known failures listed and checked; `npm run parts:tokens`; gallery
  `parts.html?colours`. Raises brand rubric "one colour, one job".
- **Composition**: `src/part-tree.js` draws each piece with a recorder;
  catalogue `uses`/`usedIn`, `--tree [id]`; gallery Built from / Used in
  links; atoms carry `data-part` (first attribute, no visual change).
- Not copied: no names, code, token names or art from shadcn.

## 5. Tests that prove it
`test/parts/tokens.test.js`, `test/parts/tree.test.js` (drawn pieces equal
declared slots both ways; a sneaky undeclared slot is caught; tree text;
atoms named on a drawn screen). No rider task: nothing on a ride screen moved.

## 6. What it taught, and next
Found by the token pass: by day, zone fills Z1-Z5 and Z7 sit at 1.7-3.0:1 on
the white panel (known, fix next; the demo hold is lifted). Next only on evidence: a shared
parts registry for the owner's other apps; native `<dialog>` sheets with
focus return; fold the older hand-listed contrast checks into the registry.
Sources: ui.shadcn.com/docs, /docs/theming, /docs/registry, /docs/skills,
/llms.txt, /docs/changelog/2026-04-component-composition (read Dec 19-20).
