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
                                              the release check, which blocks (ADR 0117)
```

| Piece | Where | Loaded |
|---|---|---|
| Orientation, bar, principles, push rule, phases | `CLAUDE.md` | always |
| Workflows | `.claude/skills/*/SKILL.md` | on demand; by hand in a cloud job (see What loads where) |
| Roles | `.claude/agents/` builder, blind-rider, judge, reviewer | when spawned; in a cloud job as `domestique:<name>`, else by hand (ADR 0070) |
| Anthropic's docs, one section at a time | `node tools/kit/docs.mts`; what we rely on: `docs/anthropic-docs.json` | when a question is about Claude itself |
| Kit self-measure | `node .claude/kit-check.mjs` | by retro |
| Ideas and their fate | `docs/ideas.md`, and how one is taken in | he drops an idea |
| Reverse-engineered references | `docs/absorb/` | by absorb |
| Evals: every check that scores behavior, its cost, when it runs, how it retires | skill `evals` (its `registry.json` and `stale.mjs`), `docs/evals.md` (ADR 0020) | adding, choosing or trimming one |
| Why the repo is shaped this way | `docs/adr/` (how: its README) | on a structural call |
| Research method (method, sample, SEQ, intervals, AI-rider bias) | skill `ux-research`; deep brief in the project folder `experts/ux-research.md` | planning or judging an evaluation |
| Expert lenses (architect, systems, data, product, information architecture, a11y, security, perf, UX research, dual audience) | skill `review`, `tools/loop/reviewers.mts`, agent `reviewer` (ADR 0017) | before a push |
| Numbers | `metrics/README.md` says which files are still written and which are history | by scored-loop |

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
| Hooks and permission rules (`.claude/settings.json`) | run | no, says the guide. A guarantee lives in `tools/ci/push.mts` and the release gate |

A helper's opening, asked only to say ok: `general-purpose` 137,797 tokens, one limited to two tools 73,133. Our riders,
judges and reviewers are written as limited types but start as general ones here until the plugin is on. Two tools is a rider's limit; the other three have more, so measure each. Spawn a
helper for parallel work, noisy reading or fresh eyes, never for a better answer.

## Briefs and close-out are scripts (P-290)
The orchestrator writes only the task paragraph; the boilerplate (setup with
the real origin, off-limits files, commit identity and trailer, push rule,
lenses, close-out, report shape) is printed by
`node tools/kit/brief.mts --task "..." --name <slug> [--findings F-1] [--files "<globs>"] [--no-src] [--private-ok] [--lessons 33,64,40]`.
Before it, read `node tools/kit/lessons.mts --list` against the task and name the (at most three) past misses it is likeliest to
repeat. Trial, Dec 23: one job repeated its old mistake in 7 runs of 7 without the right lesson in view (all had read the Rules index),
and in 0 of 5 with it: shown as they edited (3) or named in the brief (2). Matching lessons to files by path and words showed the right one for 9 of 38 past repeats, so a reader picks.
After a push, `node tools/kit/close.mts --sha <pushed>` asks whether he can now do the thing (ADR 0071) and prints the lenses that sha
needs. What was looked at goes in the pull request's text; there is no log to append to (ADR 0117).

## Measures
Outcome first: can he do the thing, and does the release check still catch the old bugs put back into it (`deploy.yml`, job `faults`).
Cost: how long the release check takes (GitHub keeps every run) and the evening spend check. `kit-check.mjs`, on demand, gives brief sizes,
rework, phase tags, structural commits with no ADR and how old our reading of Anthropic's docs is.

## Brief sizes at creation (Dec 19, 2026)
Recorded by `node .claude/kit-check.mjs`.

| File | Lines | Words |
|---|---|---|
| CLAUDE.md (always loaded) | 96 | 841 |
| skills: absorb, fan-out-reconcile, idea-intake | 51, 59, 53 | 475, 521, 494 |
| skills: retro, scored-loop, stream-pickup | 56, 52, 52 | 556, 459, 457 |
| agents: blind-rider, builder, judge | 20, 24, 26 | 159, 216, 234 |

## How the kit upgrades itself
The `retro` skill, when the kit feels slow or long: take out what no recent run needed, before adding anything. Rule of thumb for newer
models: state the outcome and the check that proves it; delete procedure and warnings that no recent run needed.

Retired Jan 1, 2027: `adr` (records came out the same without it, two cases each way; now `docs/adr/README.md`), `stream-pickup` (work starts from a brief,
which says the same; now the agent `builder`), `idea-intake` (repeated `docs/ideas.md`, and asked for his words in a public file).
