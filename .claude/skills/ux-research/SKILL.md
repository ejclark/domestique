---
name: ux-research
description: Plan or judge any Domestique evaluation (blind-rider round, expert review, heuristic pass, walkthrough, variant comparison, owner debrief, new task bank or scale) by research method - pick the method for the question, size the sample, use standard instruments (SEQ, SUS, UMUX-Lite) and intervals, control synthetic-rider bias, and trace each finding to a re-test. Load before scored-loop or fan-out-reconcile plans a round, and when reading a score someone will act on.
---

# UX research

Outcome: every number we act on comes from a method that fits its question,
says how sure it is, and survives a second source. Deep reference (methods,
published wordings, stats, sources): `/mnt/project-files/domestique/experts/ux-research.md`
(project folder; absent in CI). Audit of our process: `docs/ux-research-audit.md`.

## 1. Question first, then method
| Question | Method here | Sample |
|---|---|---|
| Can they do it? | blind riders on tuned + held-out tasks | 30+ attempts to state a rate |
| Where, why do they stumble? | expert mode (`--mode expert`), heuristic review, cognitive walkthrough for multi-step flows | 3-5 evaluators find most problems |
| What's missing? | job stories ("When..., I want to..., so I can..."), `--ask`, owner's moment, forums | until themes repeat |
| Is B better than A? | same tasks, matched persona mix, keys fixed first, judge + sensei | say what gap n can detect |
| Will he keep using it? | owner diary: 3 post-ride questions, readiness check-ins | AI riders can't answer this |
| Can they find it in the menus? | tree test (success, directness) on text menus | ~50 unmoderated |

Unmoderated (our panel) is cheap and fixed; when the why is unclear after a
round, add a probe: expert mode, or one follow-up question to the owner.

## 2. Instruments in their published wording
- **SEQ** after each task (default in `render.mjs`, wording in
  `tools/ux-eval/seq.mjs`): "How easy or difficult was it to complete this
  task?" 1 very difficult to 7 very easy. Published average about 5.5.
  `--seq legacy` only to rerun a pre-Dec-19 round like for like.
- **SUS** (10 items, 5 points; odd minus 1, even 5 minus; sum x 2.5; average
  68, not a percent) or **UMUX-Lite** (2 items, 7 points; (a-1+b-1) x 100/12;
  SUS-equivalent 0.65x + 22.9) for the owner after a week of use or a demo.
- **Severity** 0-4 from frequency, impact, persistence. One rider's 3 is a
  candidate (ADR 0015).

## 3. Say how sure
- Task success with its 95% adjusted Wald interval (`score.mjs`, `rounds.mjs`
  and the lap card print it; `tools/ux-eval/stats.mjs`). A point estimate over
  the bar with a lower bound under it is "not yet"; the two-round rule exists
  for that.
- Attempts by one rider are clustered: report attempts and riders.
- 3 riders find problems; they never measure a rate or an ease change.
- Pre-name target tasks; 30 tasks x 5 variants will throw up a chance winner.

## 4. Synthetic-rider bias controls (every round)
- Expect positive-skewed ease and false-positive or duplicate friction; read
  answers, merge friction by element, confirm severity 3 with a second source.
- Panel blind spots: cross-screen consistency, voice vs screen, layout. Cover
  them with audit, replay, deploy shots and the review lenses.
- Calibrate: compare the panel's verdict on a change with the owner's
  (`signal.mjs` ledger, private; lap card "Panel vs owner"). Disagreement
  twice in an area means re-brief that persona or add a held-out task.
- No key leakage (paths, alt text, captions, `where`); keys written first.
- Held-out sets wear out: rotate every two rounds; held-out counts for the bar.
- The renderer is not the phone: check layout findings on the live page.

## 5. Close every finding
Problem or opening in `metrics/findings.jsonl` (generic words). A fix appends
`status: fixed` with the sha; it is only `verified` after a re-test on the same
task: `node tools/loop/research.mjs` lists what to re-test next round, and
`research.mjs --verify F-n --by "<round: result>"` (or `--reopen`) closes it.
The `research` loop on `node tools/loop/loops.mjs` tracks the share verified.

## 6. Report
n (attempts, riders, personas), the interval, the misses as quoted answers,
what the method can't tell us, and the second source that agrees or doesn't.
