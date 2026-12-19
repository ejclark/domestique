# Evals: behavior tests scored over many samples

A unit test asks "is this exact output right?" once. An eval asks "how often
does this behavior hold?" over many samples (riders, noise seeds, sleep
histories, commits), and answers with a pass rate and its 95% interval.
Cases are written as behavior, Given / When / Then, the BDD shape the owner
works in. Why we adopted them, and the method: ADR 0020. Sourced research
brief (graders, rubrics, sample sizes, drift, pass^k, agent evals): project
folder `evals/research-brief.md`.

```sh
node tools/evals/run.mjs                  # every suite, ~4 min (voice sweep: 84 rides)
node tools/evals/run.mjs --suite agents   # voice | readiness | difficulty | agents
node tools/evals/run.mjs --gherkin        # the cases as Given / When / Then
node tools/evals/run.mjs --record         # append to metrics/evals.jsonl (loop board: coach, agents)
node tools/evals/judge.mjs --render --out <dir>   # model-as-judge prompt for spoken lines
node tools/evals/judge.mjs --score <dir>/lines.json a.json b.json
```

Two kinds of case:
- **Regression**: guards what works. Must stay at 100%; the run exits 1 when
  one slips. A capability case that holds steadily graduates to regression.
- **Capability**: something we are growing; its rate is the number to move.

## The map: what we already had, in eval terms

| Check | Eval terms | Grader | Samples | Gap it leaves |
|---|---|---|---|---|
| `npm test`, answer-key tests | unit tests, exact outputs | code | one case each | tests the cases we thought of; none rode threshold by heart rate (E-1) |
| Mutation (`tools/mutate`) | eval of the tests themselves | code | planted bugs | per module, by hand |
| Replay (`tools/replay`) | trajectory eval of the voice | code (line vs screen, airtime) | 7 personas, one seed, one plan at a time | one seed; plans and modes run by hand; scores logged by hand in `docs/voice-scores.md` |
| Blind riders, tuned bank (`tools/ux-eval`) | capability eval, golden set | model riders + answer keys, 95% CI | 30 tasks x riders | the tuned bank drifts toward the builders (contamination) |
| Held-out bank (v1, v2) | held-out eval set, keys written first | model riders + keys | 30 tasks | rotates by hand (ADR 0015) |
| Eyes-off riders | capability eval of voice alone | model riders + keys | 14 rides | small n, wide intervals |
| Pixel riders, deploy shots | visual regression | model riders; pixel diff with a control run | per deploy | none new |
| Expert lenses (ADR 0017) | human-style review | model reviewers, precision tracked | per change | not a rate over samples |
| `kit-check` | agent-kit health | code | git, 7 days | counts misses, no pass rate per rule, no history |
| Owner signals (`signal.mjs`), panel calibration | judge calibration | the owner | his reactions | few labels so far |

What was missing: (1) the coach's own judgment calls, swept across riders,
seeds and histories instead of the few cases with tests; (2) properties that
must hold for any input (make the data worse, the call never gets harder);
(3) the agents' rule-following as a rate with history; (4) a judge for what
code can't grade in a spoken line, checked for agreement; (5) scores over
time on the loop board.

## The cases (tools/evals)

| Id | Kind | Behavior (Then) | Grader | Samples |
|---|---|---|---|---|
| V-1 | regression | no spoken line contradicts the screen it was heard with | code | 3 plans x 2 modes x 7 riders x 2 seeds |
| V-2 | regression | by heart rate, never "near your max" over an in-band screen (E-1) | code | heart-rate rides of the sweep |
| V-3 | capability | step changes, choices and warnings are never dropped | code | sweep |
| V-4 | capability | under 30 s of silence while out of band | code | sweep |
| V-5 | capability | talk under 12%, at most 5 lines in a minute | code | sweep |
| R-1 | regression | lower this week's HRV: the call never gets harder | metamorphic | 300 seeded histories |
| R-2 | regression | shorter sleep last night: the call never gets harder | metamorphic | 300 histories |
| R-3 | regression | headline and glance name the same call; no NaN or undefined | property | 300 histories |
| R-4 | regression | under 14 HRV readings: no call, and it says why | property | 50 thin histories |
| D-1 | regression | level in 85-105%, raise at most 2% a ride, easing never blocked, kept raise needs 2 strong | property | 500 random rides |
| A-1..A-6 | capability (A-6 regression) | Phase trailer, Refs #, subject rules, ADR on structural, spark within an hour, green pushes | code over git and `metrics/ci.jsonl` | every commit since each rule appeared |
| J (judge.mjs) | capability | spoken lines: act, number, unit, brief, calm | two model judges, Cohen's kappa | 40 distinct lines |

Keys aren't written from the rule they check (that would be circular).
Readiness and difficulty use relations and properties; the voice uses the
line-vs-screen check; the judge uses a rubric.

## Rules for working with evals
- **Read the failures before the rate.** The first V-2 run failed 3 power-mode
  rides where near max overruling a power band is the design; the grader was
  wrong, not the coach. A-4 inherits kit-check's guess that any
  `src/*state*.js` is ride state.
- **A finding from a sweep becomes a test.** E-1 is pinned in
  `test/acceptance/evals.test.js` so `npm test` holds it on every push.
- **Judges agree with each other more than with people.** Two runs of the
  same model agreeing (kappa near 1) is consistency, not correctness. Judge
  rates count once the owner has labelled a sample and the judge matches his
  pass and fail calls (critique shadowing).
- **Synthetic data only** (ADR 0003): seeded histories and replay riders,
  never the owner's numbers.
- **Change a case, log it.** A changed key or grader moves the score with no
  change in the coach; say so in the commit (as `docs/ux-keys-changelog.md`).

## What the evals caught (Dec 19)
- **E-1, fixed in 6ec340f:** with no threshold heart rate set, the threshold
  plan's heart-rate band tops out at 90% of max, where the near-max guard
  starts, so at the band's own top the coach said "near your max, ease to
  about 150 watts". The sweep over plan x mode x persona found it (introduced
  by 13f6b54; bisected); no test rode threshold by heart rate.
- **Judge round 1 (40 lines, two judges):** both flagged the steady-ride
  status line ("Heart rate 147. 131 watts. Cadence 86. Power under your
  band. 7 minutes in band so far."): five numbers in one breath, says under
  the band without saying what to do, and counts minutes in band while under
  it. Both flagged the VO2 dose judged in watts while coaching by heart rate
  ("That one stayed under 212 watts, so it added little VO2 work"). Logged as
  candidate findings; the judge's "unit" criterion was too strict on status
  readouts, so its rate is not trusted yet.
