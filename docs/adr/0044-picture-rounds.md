# 0044 Picture rounds: riders judge a drawn view from its picture, keyed from the ride's facts

- Status: proposed (the method ran; the screens it shaped wait for the owner's yes)
- Date: 2026-12-22
- Structural: a new test method beside the text rounds (0005, 0029) and pixel riders (0031)

## Context
The three new ride views are drawings. Text rounds put a drawing into words and lean easy (docs/ux-eval.md), and the
frozen bank's live tasks were written for older panels. We needed a score for these views, with questions riders hadn't
seen, for few tokens.

## Decision
- `tools/ux-eval/view-shots.mjs` shoots any view at any ride moment from any checkout, at the height Chrome leaves on the
  Pixel 6 (412 x 813), and writes what was true then (watts, target, time left, what's next) from the readings and plan.
- A separate agent writes one question and key per moment from those facts, before seeing a screen: 12 moments to work on,
  12 held out for the last round, the same twelve kinds of question in both.
- `tools/ux-eval/view-round.mjs` prompts one agent as a panel of three, opaque picture names, and grades. The honest n is
  tasks (12), so the interval is wide: read the misses, and trust a gap only when several tasks flip.
- Before and after are always shot from two checkouts with the same rider, and the last round rides unseen questions on both.

## Result (Dec 22)
| Round | Screens | Questions | Tasks solved | Answers right | Ease (SEQ) |
|---|---|---|---|---|---|
| 1 | live | first 12 | 7 of 12 | 64% | 3.6 |
| 2 | prototype | first 12 | 11 of 12 | 92% | 5.6 |
| 3 | live (4ff32d6 on) | new 12 | 9 of 12 | 75% | 4.4 |
| 3 | Bars | new 12 | 10 of 12 | 83% | 4.8 |
| 3 | prototype | new 12 | 12 of 12 | 94% | 5.9 |
| 3 | prototype, pictures softened | new 12 | 12 of 12 | 97% | 6.1 |

After round 3 three wordings changed and were not ridden again: "3 min" for "3:00", "then" before the next target, and
beats left to max beside the heart number. Pictures and answers: `/mnt/project-files/domestique/rounds-r1/`.

## Options weighed
- Re-key the frozen bank and use the text render: keeps history comparable, but words can't show a tiny fan or a cut label.
- Pixel riders as they were: start, old live tasks and summary only, keys tuned to older screens.

## Consequences
- Scores here don't compare with text rounds (5.3 on the old screens) and stay out of `docs/ux-scores.csv`.
- The held-out twelve are spent: the next round needs a new set (ADR 0015).
- A picture can't show motion, sweat or a real glance; the owner's ride outranks it.
