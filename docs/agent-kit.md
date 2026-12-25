# Agent kit: how the pieces fit

The kit lets a cold Claude session pick up Domestique work from the repo
alone, keeps the always-loaded part small, and measures and upgrades itself.

```
owner idea ──▶ absorb (if a reference) ──▶ docs/ideas.md ─▶ issue or brief
                                                               │
 CLAUDE.md (always loaded, <120 lines)                         ▼
 LESSONS.md (read first)                  builder ──▶ build test-first ──▶ push
                                          │   ▲                            │
                     open design question ▼   │ keep only if scores hold   ▼
                              fan-out-reconcile ──▶ scored-loop ◀──────────┘
                          (builders ▸ blind riders ▸ judge)   │
                                                              ▼
                               metrics/*.jsonl, stream logs ──▶ the retro ─▶ kit upgrades
```

| Piece | Where | Loaded |
|---|---|---|
| Orientation, bar, principles, push rule, phases | `CLAUDE.md` | always |
| Workflows | `.claude/skills/*/SKILL.md` | on demand; by hand in a cloud job (see What loads where) |
| Roles | `.claude/agents/` builder, blind-rider, judge, reviewer | when spawned; in a cloud job as `domestique:<name>`, else by hand (ADR 0070) |
| Anthropic's docs, one section at a time | `node tools/kit/docs.mjs`; what we rely on: `docs/anthropic-docs.json` | when a question is about Claude itself |
| Kit self-measure | `node .claude/kit-check.mjs` | the retro |
| The loop that runs all of this | `docs/loop.md`, skill `loop`, `npm run loop` | each lap |
| Ideas and their fate, and how one is taken in | `docs/ideas.md` | he drops an idea |
| Parts, gauges, colours | `docs/parts.md`, `npm run info` | drawing a number |
| Reverse-engineered references | `docs/absorb/` | by absorb |
| Evals: every check that scores behavior, its cost, when it runs, how it retires | skill `evals` (its `registry.json` and `stale.mjs`), `docs/evals.md` (ADR 0020) | adding, choosing or trimming one; each retro |
| Why the repo is shaped this way | `docs/adr/` (how: its README) | on a structural call |
| Research method (method, sample, SEQ, intervals, AI-rider bias) | skill `ux-research`; deep brief in the project folder `experts/ux-research.md` | planning or judging an evaluation |
| Expert lenses (architect, systems, data, product, information architecture, a11y, security, perf, UX research, dual audience) | skill `review`, `tools/loop/reviewers.mjs`, agent `reviewer` (ADR 0017) | before a push |
| Numbers | `metrics/` (schema in `metrics/README.md`), `docs/ux-scores.csv` | by retro, scored-loop |

Spawning: only the session with the Agent tool (the orchestrator) can spawn
agents. Builders render rider prompts to files and hand back the paths.

## What loads where (probed Dec 23, 2026)
Anthropic's guide says a repository can bring rules, skills, agents and hooks. Our jobs run as cloud threads of a
project, which load less, so nothing we depend on may sit only in the right-hand column's "no" rows.

| In the repo | A session he opens in this folder | Our cloud jobs |
|---|---|---|
| `CLAUDE.md` | loads | loads |
| Rules by path (`.claude/rules/` with `paths:`), a `CLAUDE.md` in a subfolder | load when a matching file opens | no: a probe of each stayed silent (`Read`, `head`, `sed -n`) |
| `.claude/skills/`, `.claude/agents/` | load | not listed in the job that looked, and a job the night before reviewed with general helpers; the guide says some threads skip them |
| Plugins turned on for his account | load | load, says the guide: `domestique:<name>` helpers (ADR 0070), not yet seen in a job |
| Hooks and permission rules (`.claude/settings.json`) | run | no, says the guide. A guarantee lives in `tools/ci/push.mjs` and the release gate |

A helper's opening, asked only to say ok: `general-purpose` 137,797 tokens, one limited to two tools 73,133. Our riders,
judges and reviewers are written as limited types but start as general ones here until the plugin is on. Two tools is a rider's limit; the other three have more, so measure each. Spawn a
helper for parallel work, noisy reading or fresh eyes, never for a better answer.

## Briefs and close-out are scripts (P-290)
The orchestrator writes only the task paragraph; the boilerplate (setup with
the real origin, off-limits files, commit identity and trailer, push rule,
lenses, close-out, sparks, report shape) is printed by
`node tools/kit/brief.mjs --task "..." --name <slug> [--findings F-1] [--files "<globs>"] [--no-src] [--private-ok] [--lessons 33,64,40]`.
Before it, read `node tools/kit/lessons.mjs --list` against the task and name the (at most three) past misses it is likeliest to
repeat. Trial, Dec 23: one job repeated its old mistake in 7 runs of 7 without the right lesson in view (all had read the Rules index),
and in 0 of 5 with it: shown as they edited (3) or named in the brief (2). Matching lessons to files by path and words showed the right one for 9 of 38 past repeats, so a reader picks.
After a push, `node tools/kit/close.mjs --sha <pushed> --findings F-1 --stream <s> --note "..." [--read architect:changes,data:pass]`
appends the fixed rows, review rows and stream line, and says whether that sha
still needs a fresh reader; commit that and push once more. `--skills` names only skills whose file was opened.

## Stream log line (one per push)
`/mnt/project-files/domestique/streams/<stream>.log`:
`<ISO time> <sha> phase=<explore|exploit> skills=<a,b> <what changed, for a rider>`

## Measures
Outcome first: task success and ease per task (`docs/ux-scores.csv`),
severity 3-4 open (issues). Then cost, judged on **exploit** work only:

| Measure | Definition | Source |
|---|---|---|
| Rounds per hour | rounds completed per stream per active hour | `metrics/rounds.jsonl` |
| Push-to-live | median minutes from push to green deploy | `metrics/ci.jsonl` |
| Rework | (reverts + Fix commits + red pushes) / commits, and LESSONS entries added after a merge | git, `kit-check.mjs` |
| Variants tried vs shipped | per fan-out; healthy is a real contest, not 1 of 1 | `metrics/variants.jsonl` |
| Turns (or tokens) per shipped change | session turns, and tokens where readable, / commits kept | `metrics/rounds.jsonl` |
| Guidance drift | sections of Anthropic's docs we rely on that changed since checked | `docs.mjs --changed`; `kit-check.mjs` says when it's due |
| Brief size | lines and words of CLAUDE.md, each skill and agent, growth over 5 versions; words of each brief an orchestrator sends | `kit-check.mjs`; `briefWords` in rounds rows |
| Skill use | skills named per log line; unused skills flagged | stream logs |
| Decisions recorded | structural commits with no ADR, since `docs/adr/` began | `kit-check.mjs` |
| Owner touches | times the owner had to re-brief or answer a question the check-in rule didn't require | retro notes |
| Reviewer value | how often fresh readers ask for changes, next to self-walks; per lens: reviews, raised, real (later fixed or confirmed), noise | `tools/loop/research.mjs`, `metrics/reviews.jsonl` |
| Research closure | share of fixed findings verified by a re-test | `research.mjs`; loop `research` |

Rows written by this kit add `phase` and, for rounds, `stream`, `turns`,
`briefWords`, `kind` (`round`, `retro`) alongside the fields
`metrics/README.md` defines.

## Brief sizes at creation (Dec 19, 2026)
Recorded by `node .claude/kit-check.mjs`; the retro compares against these.

| File | Lines | Words |
|---|---|---|
| CLAUDE.md (always loaded) | 96 | 841 |
| skills: absorb, fan-out-reconcile, idea-intake | 51, 59, 53 | 475, 521, 494 |
| skills: retro, scored-loop, stream-pickup | 56, 52, 52 | 556, 459, 457 |
| agents: blind-rider, builder, judge | 20, 24, 26 | 159, 216, 234 |

Baseline flags: no stream log names a skill yet; no commit carries a
`Phase:` trailer yet (72 of 72 in the last 7 days).

## The retro: how the kit upgrades itself
Weekly, or when a round felt slow. Three scripts do the counting: `node .claude/kit-check.mjs --days 7` (brief growth, rework,
decisions with no record), `node tools/loop/loops.mjs` (loops flat, slipping or at target), `node .claude/skills/evals/scripts/stale.mjs`
(evals broken or overdue). Then ask what a script can't:
- **Repeated by hand?** The same commands or fix each round: script it.
- **Rework?** For each revert or lesson after a merge, which check would have caught it before the push? Add the check, not prose.
- **Anything rising while its sibling fell?** Possible score-gaming: does the task bank still measure the job?
- **Did we ask or make him repeat something we could have known?** Fix the doc that was missing.
- **Would a new model do as well without it?** For a skill, brief or warning: run a few real cases without it. State the outcome and
  the check that proves it; delete procedure no recent run needed.
- **Explore work shipped twice?** Tag it exploit and start measuring its cost.

Fix what you own now ("Kit: ..."), file the rest as an O-n idea, add a `kind: "retro"` row to `metrics/rounds.jsonl`.

## When a skill is worth writing
Try the job without one first. Write down only what came out wrong, or what Claude can't know: how *we* do it, and why
([best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)). A fixed sequence is a script; a rule
that must hold is a check in `tools/ci/push.mjs`; something read once is a doc. Keep three real cases beside it, and run them again when
the model changes: once Claude does as well without it, it goes, with a line here.

How often a skill was opened can't be told from the stream logs before Dec 25: the close-out wrote `review` whatever was opened.
These went because a doc, a script or a helper already does the job; nothing in the work since Dec 23 showed a need for them.

| Retired Dec 25 | Why | Where its content went |
|---|---|---|
| `adr` | records came out the same without it (2 cases each way) | `docs/adr/README.md` |
| `stream-pickup` | work starts from a brief now, which says the same | agent `builder` |
| `idea-intake` | it mostly repeated the format in the doc, where ideas were already being filed | `docs/ideas.md` |
| `parts` | `npm run info` prints the rules and tests hold them; never tried by itself (P-256) | `docs/parts.md` |
| `retro` | a list of questions, half of them now scripts | the section above |
