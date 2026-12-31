# 0139 The place stays under a key

- Status: accepted
- Date: 2026-12-31
- Structural: test method (`tools/e2e/by-keys.mjs`), what stops a release (job `e2e` in `deploy.yml`)
- Extends: 0022 (ideas, not a stack), 0049 (the browser run in the gate), 0117 (no process somebody has to keep alive)

## Context
Screens here are written by AI. Names and contrast are checked, behavior by key wasn't. axe-core 4.14 found two faults of WCAG A or AA on ten screens, and two kinds more at 176 moments of a workout. A walk by key found that seven of eleven presses in
Plan settings lose the place: the choice is drawn anew, and the next key starts at the top of the page. A finger never shows it. Whoever goes by key, by switch or by ear meets it at every press.

## Decision
- **The release check presses every button of six screens by key, and "End workout" in a workout; Tab goes round a stopped one.** What is pressed keeps its place. A box over the page takes the place, holds it against Tab, shuts by Escape and gives it back.
- **Known faults are a list that only gets shorter** (`KNOWN`): a new one stops the release, and so does a line that no longer holds. It starts empty.
- **Whether to take a component library stays open.** The trial below covered one easy screen, built once each way. The walk is worth having with a library or without one.

## Options weighed
- **React Aria or Web Awesome.** One settings screen built once with each and once by hand: 33, 35 and 33 of 36 questions on behavior, a tie by the rule set beforehand, and too easy a screen to settle it. Sent compressed: 153, 97 and 9 KB.
- **axe in the gate.** It found nothing of this kind, and it has to be fetched for each run. Names are asked already (0135). Contrast at every stop would be what it adds; left open.
- **Focus set by the walks that are there already.** It would show rings where those walks compare pictures.

## Consequences
- Easier: a fault of this kind is named before it ships, with the screen and the button.
- Harder: about 80 s of browser time in two walks, more when the machine is full.
- It doesn't hear what a screen reader says, press the arrows inside a choice, or press anything else in a workout than "End workout", whose question let Tab out and ignored Escape until this change. A button that goes away with its screen isn't called a fault, though the place is lost there too. One it can't find again after other presses is named in the run's record, not called a fault.
- Tried: 6 of 6 planted faults seen, 5 of 5 harmless changes let through (`by-keys-plants.mjs`), 20 of 20 runs of one version alike.
- Delete it when a year brings no stop.
