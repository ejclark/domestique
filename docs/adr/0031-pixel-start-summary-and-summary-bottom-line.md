# 0031 Pixel riders reach start and summary; the summary render opens with its bottom line

Status: accepted (Dec 20, 2026); pixel riders parked Dec 23 (ADR 0020 addendum), and re-testing F-62 is one of the things that brings them back

## Context
F-43 and F-62 are about size and order: the answer sat smaller than a number beside it, or below the fold of a long card. Text riders can't see either, and pixel riders (tools/pixel-eval) only reached live-ride tasks, so the re-tests used a scratch camera that skipped reduced motion and caught a fade mid-way (lesson 87). Then F-62 added a bottom line at the top of the after-ride summary (src/bottom-line.js), which changes what the text render shows on every summary task.

## Decision
- `shoot.mjs` shoots start tasks whose sensors are live or quiet and the strap-only summary (P-338), through the same harness and reduced motion as live tasks. Its summary ride is a replay rider, close to the text screens' made-up ride but not equal (load 60 against 73), so pixel and text scores are never pooled.
- `screens.mjs` renders the summary's bottom line first (bottom, then top). Text rounds on summary tasks before 77eb276 aren't comparable with later ones: start a new summary baseline at the next full round.
- The F-43 and F-62 re-tests (Dec 20) were ad-hoc pixel rounds: the old ease wording (scale legacy-ease, not SEQ), one panel agent (3 reading styles) plus one independent rider per side, so about 2 effective observations per task per side. They show direction only, carry no interval, and stay out of docs/ux-scores.csv. The F-43 rounds used the scratch camera and the F-62 rounds shoot.mjs, so their numbers aren't chained.

- Amended Dec 21 (round 12): the text render follows the page's folds and, with `--page` or a task's `glance: true`, its default ride view (Bars). Riders had been reading text the phone hides and a ride view it no longer opens with. The frozen bank keeps the old panels until its live keys are re-judged, so its ledger stays comparable; the held-out bank, which carries the bar, reads the page.

## Consequences
The next older-rider re-test of a start or summary screen runs from the repo tool and render.mjs's SEQ prompt, with 5 or more independent riders before anything is called verified. F-62 stays "held-out unconfirmed" until hv3-sum-01 is re-run (its own task).
