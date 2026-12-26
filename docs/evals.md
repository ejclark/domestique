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
node tools/evals/run.mjs --suite agents   # voice | readiness | difficulty | agents | closes
node tools/evals/run.mjs --gherkin        # the cases as Given / When / Then
node tools/evals/run.mjs --record         # append to metrics/evals.jsonl (loop board: coach, agents)
node tools/evals/judge.mjs --render --out <dir>   # model judge for spoken lines (parked, see the registry)
node tools/evals/judge.mjs --score <dir>/lines.json a.json b.json
```

**On every push:** `test/evals-gate.test.js` runs a fast slice (about 4 s)
inside `npm test`, so the shared push and CI both run it: every plan x mode x
persona on the quick plan, plus edge riders with no threshold heart rate on
the full first threshold block. It was proven by planting E-1 twice; both
plants fail it. Re-plant after changing the riders or the slice: a gate that
can't catch its own bug is decoration.

**Bug museum:** every problem marked fixed in `metrics/findings.jsonl` needs a
test that names its id (`F-n` in the title or a comment). `node
tools/evals/museum.mjs` lists coverage and any gap; `test/evals.test.js`
fails the push when a fix has no named test. A problem no code can check
(a process miss) says so with a row `{"id": "F-n", "guard": "none: why"}`
and is listed apart. It checks that a test names the problem; `node tools/evals/plant.mjs`
checks the test still fails when the bug comes back: each plant in
`tools/evals/plants.json` puts one fixed finding's bug back in a scratch copy
and runs the tests that name it (suite `plants`, case M-1, about 1 minute).
First run (Dec 20): 5 of 6 caught; the escape was E-1's watch-line plant,
which only the gate caught and the gate didn't name F-57. Named now: 6 of 6.
Add a plant whenever a fix is a code change a one-line edit can undo.
At start (Dec 20): 42 of 51 named; 49 of 49 after tagging the tests that
already guarded them, one new test (F-50) and two marked as process misses.

Two kinds of case:
- **Regression**: guards what works. Must stay at 100%; the run exits 1 when
  one slips. A capability case that holds steadily graduates to regression.
- **Capability**: something we are growing; its rate is the number to move.

## Every eval, and its life cycle
One row per eval, code or model, with what it guards, why, when it runs, its cost and status:
`.claude/skills/evals/registry.json`. Adding, running, demoting and retiring them: skill `evals`.
`node .claude/skills/evals/scripts/stale.mjs` lists the overdue, too easy and lost ones (free, a second).

## What the research says (read Dec 23)
| Practice | Backed by | Us |
|---|---|---|
| Grade with code where a rule can be written, then a model, people last | [Anthropic docs][a1] | same |
| Start from real failures, 20-50 tasks; read the transcripts | [Anthropic engineering][a2] | same: F-n findings, rides |
| Capability cases that pass graduate to regression, run on every change | [Anthropic engineering][a2] | same (ADR 0020) |
| Cheap checks on every change, costly ones on a cadence | [Husain][h1] | same, plus: only when a guarded file changed |
| Choose what to run by what changed, rather than shrink the suite | [Google][g1]: of 5.5M affected tests 1.2% ever failed, and those far from the change hardly ever; [a reduction study][r1]: trimming redundant tests found fewer bugs (small C projects, planted faults) | this is why we demote before we retire |
| Always passing is a reason to run an expensive eval less, or retire it; phase out model judges sooner than cheap checks | [Husain FAQ][h2] | same, and code cases are kept: they cost no tokens |
| Say why something was retired and what replaces it | [a framework for retiring benchmarks][d1]; [Pan][p1] on eval cases (an argument, no data) | the registry's `note` |

**Where they disagree.** Anthropic says build evals before the feature, and prefers many roughly graded cases to a few
careful ones. Husain says generally don't write them first, look at real failures, and judge pass or fail with one expert.
Anthropic also shows 1-5 scales for tone; Husain wants pass or fail. We write the case first when the outcome is
plain (a rule, a bug that came back) and from failures otherwise; pass or fail, except ease (SEQ), a published scale.
**Where the docs are silent.** Anthropic's pages say a suite needs an owner and upkeep, not when to retire a case.
That part rests on software-testing research and practitioners, so it is the least proven part of our cycle.

[a1]: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
[a2]: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
[h1]: https://hamel.dev/blog/posts/evals/
[h2]: https://hamel.dev/blog/posts/evals-faq/
[g1]: https://web.eecs.umich.edu/~xwangsd/courses/w23/readings/googletest.pdf
[r1]: https://arxiv.org/pdf/2207.12733
[d1]: https://arxiv.org/html/2507.06434v1
[p1]: https://tianpan.co/blog/2026-05-16-deleting-eval-case-decision-not-cleanup

## The cases (tools/evals)

| Id | Kind | Behavior (Then) | Grader | Samples |
|---|---|---|---|---|
| V-1 | regression | no spoken line contradicts the screen it was heard with | code | 3 plans x 2 modes x 7 riders x 2 profiles (threshold HR set or not) x 2 seeds |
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
| J (judge.mjs, parked) | capability | spoken lines: act, number, unit, brief, calm | two model judges, Cohen's kappa | 40 distinct lines |
| C-1 | regression | a sheet or dialog closed by Done/Close, backdrop, Escape or Back records exactly that reason, once, with ms open | code over the fake DOM | 7 wired paths |
| C-2 | capability (known gap) | Adjust closes on Escape with reason escape, focus back on the effort bar | code over the fake DOM | 1 |
| C-3 | capability (known gap) | closing Adjust returns focus to the effort bar | code over the fake DOM | 2 |
| C-4 | regression | each way a voice line leaves records its reason (finished, replaced, stale, skipped, timeout, error, cleared) | code, scripted speaker | 8 paths |
| C-5 | regression | every line said leaves once, with a valid reason; spoken lines identical with recording on, off or throwing | code, seeded speaker | 200 scripts |
| L-1 | regression | in a room with others, a TV and its own voice, the lifting coach takes his lines and leaves the rest (ADR 0100) | code, scripted lifter: `tools/rehearse/room.mjs`, 24 workouts in `npm test`, 160 by hand; pain, stuck and stop words by themselves: `tools/rehearse/danger.mjs`; plain questions: `tools/rehearse/questions.mjs` | 4 rooms, speakers on or off |

Keys aren't written from the rule they check (that would be circular).
Readiness and difficulty use relations and properties; the voice uses the
line-vs-screen check; the judge uses a rubric.

## Close reasons: why things go away
Every sheet, dialog and voice line that goes away records one reason
(`src/close-reasons.js`, the mechanic absorbed from Base UI and Radix
open-change events). A record is `{ what, reason, at, ms }`: the surface,
the reason, when (epoch ms) and how long it was open; never text or rider
numbers. The phone keeps the last 200 (`localStorage` `ride-coach:closes`);
Settings → Copy diagnostics carries `closes.summary` (counts by surface x
reason) and `closes.last` (the newest 20). Recording only: nothing seen or
heard depends on it, and C-5 proves the voice speaks the same lines with it
on, off or broken. `record()` refuses a word outside the vocabulary.

| Reason | Means |
|---|---|
| `close-button` | the surface's own Done, Close or Back button |
| `backdrop` | a tap outside the sheet, on its backdrop |
| `escape` | Escape, or the phone's back gesture on a modal dialog (both arrive as cancel) |
| `completed` | the surface finished its job and closed itself (group ride linked) |
| `programmatic` | closed by code, no rider action known (the fallback) |
| `back`, `swipe`, `voice` | history back, a swipe, a spoken command: reserved, not wired yet |
| `finished` | a voice line spoken to its end |
| `replaced` | cut off, or swept from the queue, by a higher-priority line |
| `stale` | waited past `WAIT_MS` in the queue, dropped unspoken |
| `skipped` | a routine line (never waits) arrived while another played |
| `timeout` | never started (`STALL_MS`) or lost its end event |
| `error` | the speech engine raised a real error |
| `cleared` | dropped when the voice reset (a stall, or the Voice check tap) |

Surfaces: `adjust` (the Adjust sheet), `link-sheet` (group ride),
`feedback` (quick feedback), `voice.p3` (step, choice), `voice.p2` (warn,
nudge), `voice.p1` (status). Reading it: many `backdrop` closes on Adjust
say riders reach past Done; a high `skipped` or `stale` share on `voice.p1`
says status lines arrive when the voice is busy. Not wired yet (hotspot
`src/app.js`): the Resume panel (Resume ride, Discard) and the warning line.
Known gaps written as capability cases, not fixed: Adjust has no Escape and
returns no focus to the effort bar (C-2, C-3).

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
- **E-1 came back within 20 minutes, caught by the gate's first run:**
  6746b9f rewrote the watch line's near-max call and dropped the step that
  6ec340f passed, so the voice said "near your max" inside the band again
  while the screen didn't. Nothing failed: the acceptance test's replay rode
  the new default rider (threshold HR known), and the unit test reads
  heart-guard alone. Re-fixed with the gate; the full sweep now rides both
  profiles.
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

## Workout arc (suite `arc`, cases W-1..W-6)
`node tools/evals/run.mjs --suite arc` (about 1 minute) rides 16 whole
structured workouts (vo2 and threshold, power and heart rate, four riders)
and asks what the moment-by-moment tasks can't: is the last interval called
the last, is a heart-rate ride graded in beats, does each heart-rate rest say
how fast the beats came down, does a miss come with what to do next (and not
the same sentence three times), does the closing line carry one number from
the ride, and is a long interval ever spoken inside. First run (Dec 20, main
8104a0e): mean 30%; with `src/arc.js` 98%. The builder wrote both the checks
and the fix, so the number is a claim until blind listeners agree: the first
two (a rider, a coach, order swapped) preferred the new voice 3 of 3 each and
rated wanting it 2 → 5 and 2 → 4 of 7 (`/mnt/project-files/domestique/arc/`).
