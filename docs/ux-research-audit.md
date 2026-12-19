# UX research audit of the rider process (Dec 19, 2026)

Our evaluation process checked against the UX research brief (skill
`ux-research`; deep brief with sources in the project folder,
`experts/ux-research.md`). Severity uses the 0-4 scale riders use, applied to
the process: 3 means we could act on a wrong conclusion, 2 means we act on a
weaker one than we think, 1 is hygiene. Ids R-n are stable; status is
`fixed` (in the named push), `logged` (a spark with its P-n id, competing in
the grow lane) or `ok`. Re-run this audit when the method changes.

## What already holds up
Frozen task bank with new ids for new jobs; blind riders who never saw keys;
a separate key judge and a key changelog; a held-out bank that counts for the
bar and rotates every two rounds; Nielsen severity with single-rider
candidates (ADR 0015, consistent with Nielsen's finding that one evaluator's
severity is unreliable); an evidence ladder that weights the owner's real
rides above the synthetic panel; the open "what would make this more useful"
question; expert mode with the sweaty-hand criteria.

## Gaps
| Id | Gap | Evidence | Sev | Fix | Status |
|---|---|---|---|---|---|
| R-1 | Ease was our own wording, not the standard SEQ | prompts asked "how easy it was to find the answer, 1 very hard to 7 very easy"; MeasuringU's SEQ is "How easy or difficult was it to complete this task?" 1 very difficult to 7 very easy, average about 5.5 | 2 | `tools/ux-eval/seq.mjs`; `render.mjs` defaults to it, `--seq legacy` reruns old rounds; `rounds.mjs` tags `scale`; blind-rider agent reworded. MeasuringU found stem variants equivalent (0.07 points, n.s.), so old rounds stay comparable | fixed (this push) |
| R-1b | Eyes-off prompts and the live feedback sheet still use the old ease words | `tools/eyes-off/render.mjs`, `src/feedback.js` (other streams' files) | 1 | same SEQ module, owners' call | logged P-153 |
| R-2 | Task success reported as a bare percentage | 87% vs 93% rounds were read as movement; 30 attempts give about +-12 points; the latest held-out 98% is 87-100% | 3 | `tools/ux-eval/stats.mjs` (adjusted Wald, Lewis and Sauro 2006; t-interval for ease); `score.mjs` headline, `rounds.mjs` `pass_ci95`, lap card show the 95% interval | fixed (this push) |
| R-3 | AI riders never calibrated against the owner's real reactions | `calibration()` only matches owner verdicts to `variants.jsonl` rows with status `shipped`; none exist (kit-check: 40 tried, 0 shipped), so the lap card says "nothing compared yet"; the panel loop has no data. Published work finds LLM participants' ratings positively skewed and homogeneous (Kuric et al. 2026) | 3 | record the panel's predicted verdict for each deploy (from the round's per-task deltas) before the owner rates it; compare per area and persona; two misses in an area re-brief that persona or add a held-out task | logged P-154 |
| R-4 | No single research log with method context | `metrics/findings.jsonl` is most of it (problems F-n and openings P-n, ids, severity, source, status) but a row doesn't say which round or how many riders produced it, who reviewed it, or what re-test closed it | 2 | added `reviewer` and `retest` fields and `source: review` (`metrics/README.md`); still missing: a `round` key linking to `metrics/rounds.jsonl` and a riders-hit count | fixed in part; rest logged P-155 |
| R-5 | Nothing traced a finding to its fix and a re-test | 35 problems `fixed`, 4 `verified` (closure 10%); 4 fixed findings have no task id to re-test | 3 | `tools/loop/research.mjs`: trace on the lap card with the next round's re-test ids (tuned and each held-out bank), `--verify` / `--reopen` rows; loop `research` on the loop board (number: share of fixes verified, target 0.8) | fixed (this push); the re-test round itself logged P-156 |
| R-6 | Small samples read as rates | quick checks with 3 riders reported ease and success changes; the bar compares the point estimate with 0.9 | 2 | skill rule: 3 riders find problems, never measure a rate; the card prints n and the interval. A stricter bar on the interval's lower bound is a provocation for the retro | fixed (guidance); logged P-157 |
| R-7 | No standard post-session instrument for the one real user | owner gives Better/Worse taps and three post-ride questions; no SUS or UMUX-Lite, so no benchmarkable satisfaction number | 1 | UMUX-Lite (2 items, 7 points) after a week of real use and after demos | logged P-158 |
| R-8 | Held-out sets wear out without a count | rotation every two rounds exists (ADR 0015), but no ledger counts how many times builders have seen each held-out task's misses | 2 | count looks per held-out task; retire after two builder looks | logged P-159 |
| R-9 | Attempts are clustered by rider but no rider id is kept | `docs/ux-scores.csv` has persona, not rider; intervals assume independence | 1 | add a rider column when the CSV next changes (needs `src/feedback.js` owner, a test keeps the headers equal) | logged P-160 |
| R-10 | Multi-step flows are judged one screen at a time | first run and intervals.icu connect are sequences; prompts are single screens; no cognitive walkthrough | 2 | walkthrough prompts: the four questions per step over a rendered sequence | logged P-161 |
| R-11 | Panel monoculture and known AI blind spots | all riders share a model family; synthetic heuristic review misses cross-screen consistency and adds non-problems (Zhong et al. 2025) | 2 | skill section on bias controls; audit, replay and the review lenses cover cross-screen issues; second source before severity 3 | ok (ADR 0015 + review lenses) |
| R-12 | Single-rider severity | one rider's 3 held the bar (F-24) | 3 | candidates until confirmed (ADR 0015) | ok |

Reviewer value (ADR 0017) is measured by precision today (real vs noise per
lens); recall, counting escapes on files a lens passed, is logged as P-162.

## How to read the numbers now
- `node tools/ux-eval/score.mjs answers.json`: "Task success 87% (26/30, 95% CI
  70-95%), ease 5.9 / 7 (95% CI 5.5-6.3)".
- `npm run loop`: bar checks carry `[95% CI lo-hi%, n]`; Trace and Reviewers
  lines follow the grow lane.
- `node tools/loop/research.mjs --json`: the trace and reviewer yield as data.
