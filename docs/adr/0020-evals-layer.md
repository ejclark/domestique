# 0020 Evals: behavior cases scored over many samples

- Status: accepted
- Date: 2026-12-19

## Context
The owner asked for evals as a test layer: "effectively a non deterministic
test similar to a fitness test for more complex behavior across systems",
and "a more comprehensive behavioral test, I subscribe to BDD". Our tests pin
exact outputs for the cases we thought of. On Dec 19 a sweep of the voice
coach over plan x mode x persona found a cue no test covered (E-1: near max
said inside the threshold plan's own heart-rate band, from 13f6b54). The
coach's decisions are deterministic code; what varies is the rider, sensor
noise and history, so the way to judge them is to sample those widely.

## Decision
- `tools/evals/`: cases written Given / When / Then as data (no Gherkin
  parser; the repo has no dependencies), each run over many samples and
  scored as a pass rate with a 95% adjusted Wald interval (the same stats as
  the UX rounds).
- Two kinds: regression (must stay 100%, run exits 1) and capability (a rate
  to grow). Capability cases that hold steadily graduate.
- Graders by fit: code (line vs screen, airtime, git), properties and
  metamorphic relations for readiness and difficulty (never keys written from
  the rule under test), and a model judge for spoken-line quality with two
  independent judges and Cohen's kappa, trusted only after owner calibration.
- Agents' rule-following is an eval over git and `metrics/ci.jsonl`, each
  rule scored only on work done after it appeared in CLAUDE.md.
- Scores go to `metrics/evals.jsonl` (append-only); two loops on the board,
  `coach` (evals.coach) and `agents` (evals.agents).
- Bug museum: a fixed finding without a test that names its id fails the
  push (`tools/evals/museum.mjs`, `test/evals.test.js`); a finding no code
  can check is marked `guard: "none: why"` instead.
- A finding from a sweep becomes an acceptance test in
  `test/acceptance/evals.test.js`, so `npm test` holds it on every push.
- The full run is ~4 minutes, so it runs per lap and after voice or
  decision changes. A slice of about 4 s (`test/evals-gate.test.js`) runs in
  `npm test`, so every push and CI run gates on it (owner's pick, Dec 19).
  The slice is checked by planting the bug it guards.

## Consequences
- The coach's judgment is measured where riders actually vary, not only at
  the points a builder chose.
- A judge or grader can be wrong; every report reads the failures first
  (`docs/evals.md`). The first V-2 run had a grader bug, caught that way.
- The gate covers only what its slice and edge riders reach; anything else
  is caught a lap later by the full run.

## Addendum (2026-12-20): close reasons
Sheets, dialogs and voice lines record why they went away
(`src/close-reasons.js`, a fixed vocabulary; mechanic from Base UI and Radix
open-change events). Suite `closes` asserts it through a fake DOM and a
seeded speaker (C-1..C-5, `docs/evals.md`); known gaps (Adjust has no
Escape, returns no focus) are capability cases at 0%, not fixes. The log is
recording only, stays on the phone (last 200) and reaches agents through
Copy diagnostics, with no text or rider numbers (ADR 0003).

## Addendum (2026-12-23): one life cycle, and nothing dropped without a note
The owner asked for one place that says what an eval is made of, when it runs and how it ends. Skill `evals` holds it;
`.claude/skills/evals/registry.json` has a row per eval, code or model, and names what it leaves out; `stale.mjs` there reads
it with run.mjs's case list, the score logs and git. It exits 1 when a guarded file is gone, a reason is missing, a scored case
no longer runs, or a row was deleted, with no note. It can't see a guard taken off a row or a check that got weaker.
**Replaces** "runs per lap" in the decision above: a code suite runs when a file it guards changes, the agents suite with a wide
round. The laps weren't running it anyway (none from Dec 19 to 23, over 18 commits to what the voice suite guards); given up is
the chance find in a lap where nothing it guards changed.
**Parked**: the model judge for spoken lines (never checked against the owner's own calls) and pixel riders (ADR 0031; newer
checks cover most of it). The registry holds each one's status and what brings it back. An eval that
always passes is run less often if it costs tokens and kept if it doesn't; retiring needs a note on what guards the thing now.
Weighed: a prose checklist (free to write, but nothing would have shown that the coach's cases went unscored); a field on every case (true to the case, but 30 rider tasks and private banks can't carry it).
Harder: a new eval now needs a row. The script is run by the retro, not yet by `npm test`: files in `test/` publish a new
app version, so that waits for the next app change. Sources: `docs/evals.md`.
