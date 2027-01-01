# Domestique: start here

Domestique is one training app (ADR 0007: Ride coach and Recovery, then Strength, then Fuel),
led by a live voice ride coach: a static web app (TypeScript that Node runs as it is, no dependencies; only a release is bundled, ADR 0131) that reads
Bluetooth power, heart rate and cadence, coaches by voice and haptics, and tells the after-ride
story. The owner (Eric) rides a Peloton and Garmin with a Pixel 6 in Chrome (ADR 0014). `main`
deploys to Pages on every green push that changes the site (ADR 0009).

Run `npm run info` first (current picture, enforced rules; `--json`). Read the rules,
`node tools/kit/lessons.mts --rules`, before your first edit, every session (open an entry when its rule applies); add
one file per miss when you finish: `docs/lessons/<name>.md` (ADR 0125).

## The bar (judge every change against it)
- **90% task success** on the frozen task bank (`test/ux/tasks.json`).
- **Single Ease Question 6+/7** on the same tasks.
- **No Nielsen severity 3 or 4** open.
- Measured blind (fresh riders who never saw the keys), not by the builder.
  Method: `docs/ux-eval.md`. The targets: `metrics/bar.json`.

## Principles (the owner's, in brief)
- **Humans first.** The rider is mid-effort, sweaty, glancing. Prefer voice and
  big visuals mid-ride; reading is for before and after.
- **Every visual has a purpose.** Each mark answers a rider question, in words
  (what, how much, when). One color, one job.
- **Simple, not bland.** Cut what doesn't answer a question; keep character.
- **Sourced facts.** Every number or claim names its source (`src/sources.ts`);
  quote what the source says a number means, inside its stated scope.
- **Wind Tunnel brand:** navy night, lime = on target, amber = caution,
  cyan = the plan. Rubric: `docs/brand-rubric.md`. Voice: calm, exact, brief.
- **Garmin is the source of truth** (Eric, Dec 19: "All my data is in Garmin ecosystem as the source of
  truth"). On conflict (rides, FTP, threshold HR, sleep, HRV) the Garmin value wins and the screen names
  its source; our own rides export back to Garmin (FIT) so his record stays whole.
- **Judge at the system level.** A detail can look worse alone and be better
  in the whole. Examples from the owner are constructs to extract, not specs.
- **Harsh evaluation.** Find what puts the work low, fix it, raise the bar.
- **Performance is a North Star** for the product and how we build it (Eric, Dec 20): validation
  speed, iterations per minute, tokens per validated change.
- **Two audiences** (ADR 0018). Agents read most non-UI surfaces first: every
  view has a structured twin (`--json`, JSONL), stable ids, text that parses.

## Test and measure
```sh
npm test                                  # ~4,500 tests, 3-5 min in one go; faster as three at once: TEST_PART=1/3 npm test, 2/3, 3/3
npm run types                             # the ratchet: no type mistake and no `any` that main doesn't have (ADR 0153; .ts on the disk, .js in the browser)
npm run review                            # those types, and Coach: no forbidden import, no more hard-to-follow code (ADR 0154; runs by itself at the end of a turn)
npm run quick                             # before a commit, by itself: the review and the tests nearest to the change, 2 to 4 s (ADR 0155)
npm run audit                             # page audit; severity 3+ fails (each task's answer on screen: tools/ux-eval/evidence.mts)
node tools/ux-eval/render.mts --batch     # blind-rider prompts (15 a batch), no keys
node tools/ux-eval/round.mts prep|report  # a whole blind round: spawn.json, then report.md + draft findings
node tools/replay/run.mts --all --plan vo2  # voice coach vs simulated riders
node tools/mutate/run.mts src/<file>.ts   # planted-bug check after logic edits
```
Test-first: write the rider's question and answer key as a failing test in
`test/acceptance/<stream>.test.ts` (never `test/acceptance.test.ts`, W0 owns it), build until it
passes, then check the live page in power and heart rate, day and night. A ride feature ships with its
own check: one entry in `src/ride-checks.ts` (ADR 0058), and the ride asks him about it.

## End-to-end and the browser
`npm run e2e` (headless Chrome, ~30 s; in the gate, ADR 0049): first run, demo ride, intervals.icu connect in mock
mode (`?mock=icu`, fixtures in `test/fixtures/icu/`, never a real key), diagnostics. Settings →
Copy diagnostics gives a no-secrets blob to ask for instead of screenshots (`docs/e2e.md`).
- In a cloud job never start a browser from a shell: GitHub runs it, `node tools/look/ask.mts` (`docs/look.md`, ADR 0103). Close any shared browser window when done (never hold
  one idle), and always leave one free for the owner's sign-ins.

## Push rule (work on a branch; main takes pull requests that pass `test`)
```sh
node tools/ci/push.mts   # refuses untracked code; merges main in; tests what changed on a clean checkout; pushes your branch. GitHub runs the whole suite
```
- Never push another way, never push red or force-push. The pull request stays a **draft** until the owner agreed to it (agreed already: open it ready, or every job runs twice);
  then it is marked ready with auto-merge (`docs/ship-safety.md`, ADR 0048). Refused? Stop and say so; no other route.
- Small commits: imperative subject under 72 chars, a why-body, `Refs #<issue>`, a `Phase: explore` or `Phase: exploit` trailer (below).
- **No process that somebody has to keep alive** (Eric, Dec 29; ADR 0117): a check goes into the release check, where it blocks, or it isn't built.
  No logs to feed. Something real left over ends the same day as a draft that fixes it or a GitHub issue, or it is let go.
- **Expert review**: `node tools/loop/reviewers.mts` names lenses to walk (skill `review`).
- A structural call (workflow, ride state, `package.json`, new top-level folder or page, data source, test method, ownership)
  writes or updates an ADR in `docs/adr/` in the same push (skill `adr`); `kit-check` flags misses.
- **Done means he can do the thing, not that it shipped**: `tools/kit/done.mts --ask` (one fresh reader a job; close-out refuses without; off: `ON` there).
- ~2 min after live, `tools/deploy-shots/fetch.sh <merge sha>`; put `/mnt/project-files/deploy-shots/<short-sha>/` in your report.

## Who owns what
Work is split into workstreams by **files**, so builders don't collide. Issues #1-#9 are the
streams (`gh api repos/ejclark/domestique/issues`); each lists its owned files and target.
Labels `flow: queued|building|testing|live` track state. Roadmap and conflict notes, if present:
`/mnt/project-files/domestique/parallel-roadmap.md`. Hotspots: `ride.html` (the ride page; `index.html` is the list of apps), `src/app.ts`,
`styles.css`, `story.css`; W5 and W7 touch shared files, so they run alone. New CSS goes in your
own sheet; ask a file's stream (on its issue) before editing.

## Explore vs exploit
- **explore**: a new capability; prove it works for a rider. Cost is not a gate; width is encouraged.
- **exploit**: proven, repeated work; same outcome, less time and fewer tokens (`metrics/` judges only this).
Tag every piece of work with a phase; promote explore to exploit once shipped and repeated twice.

## Skills (load on demand from `.claude/skills/`)
| Skill | Use when |
|---|---|
| `stream-pickup` | starting or resuming a workstream from its issue |
| `scored-loop` | measuring a change: blind riders, severity, system review |
| `fan-out-reconcile` | an open design problem worth 3-5 competing variants |
| `idea-intake` | the owner drops an idea (goes to `docs/ideas.md`) |
| `absorb` | the owner gives an example or reference to learn from |
| `parts` | adding or changing a part, gauge or token |
| `human-model` | any work on how the lifter looks: face, hair, skin, hands, body; or a figure that reads as a doll |
| `body-motion` | any work on how a body part moves: speed, muscle under load, a run of pictures without flicker; or skills that pull a picture apart |
| `scene-craft` | any picture or clip of a place (coast, road, sky, house, riders outdoors), or drawn wind, stars, energy |
| `retro` | the kit feels slow or long: find what to take out |
| `adr` | a structural judgment call: record why in `docs/adr/` |
| `evals` | adding, choosing, trimming or retiring any check that scores behavior; evals cost too much or always pass |
| `ux-research` | planning or judging any evaluation: method, sample, SEQ, CIs, bias |
| `review` | before a push: walk the expert lenses the router names |

Agents (`.claude/agents/`): `builder`, `blind-rider`, `judge`, `reviewer`; only the session holding the
Agent tool spawns them (builders hand back prompt files). In a cloud job they are `domestique:<name>` once the plugin is on (ADR 0070); if
not listed, start a `general-purpose` helper told to read `.claude/agents/<name>.md` first and follow it. Skills are often
not listed there: open `.claude/skills/<name>/SKILL.md` yourself. How the kit fits, loads and is measured: `docs/agent-kit.md`.
How Claude itself works (agents, prompts, caching): `node tools/kit/docs.mts find <words>`, Anthropic's live docs.

## Talking to the owner
Report at the epic level on one roadmap picture, not per story. Check in only when an idea would change his
goal, costs money or needs an account, conflicts with his principles or another idea, or data says drop
something he asked for. Use leftover usage before the weekly reset; break work into parallel slices. When his
answer is needed, the question is the first line, short, with tappable answers (the task card's question and
option buttons); never inside a text block or a fold he must open (Eric, Dec 19). Builders hand it back that way.
