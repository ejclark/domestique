---
name: adr
description: Write or update an architecture decision record in docs/adr/ for a structural judgment call (workflow or CI, ride state, package.json, a new top-level folder or page, data source, test method, ownership, product boundary). Use in the same push as the change, or when a decision is reversed or superseded.
---

# ADR

Outcome: a cold session can learn why the repo is shaped this way from
`docs/adr/` alone, and `node .claude/kit-check.mjs` finds no structural
commit without one.

## When
In the push that makes the call. Structural, as kit-check reads it: touches
`.github/workflows/`, `src/*state*.js` or `package.json`, adds a top-level
folder or `.html` page, or carries a `Structural: yes` trailer. Also any call
a later builder would otherwise undo by accident (a data source, a test
method, who owns what). Routine edits to those paths: `Structural: no`.

## How (5 min)
1. `ls docs/adr/`. If a record already covers it, update that one (or add
   `ADR: NNNN` to the commit if nothing changed). If the call reverses one,
   write a new record and set the old status to `superseded by NNNN`.
2. Otherwise copy the template in `docs/adr/README.md` to the next number,
   `NNNN-kebab-title.md`, with no row in its index: `npm run info` reads the file.
3. Facts, not hopes: cite the files, workflows, measures or quotes that
   forced the choice. One line per option weighed. Consequences name what
   gets harder.
4. `proposed` when the owner must choose; `accepted` when it shipped.
5. Public repo: no names, keys, IDs or health numbers.

Keep a record under ~40 lines. Detail belongs in the doc it points to.
