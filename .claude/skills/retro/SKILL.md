---
name: retro
description: Self-improvement step for the Domestique agent kit. Reads metrics/, stream logs, git history and LESSONS.md, finds waste in how agents work (repeated steps, growing briefs, unused skills, rework after merges, explore work stuck unpromoted), and makes or proposes upgrades, including tightening the kit for stronger models. Use at the end of each round, every ~5 pushes on a stream, or when a round felt slow.
---

# Retro

Outcome: the next round is cheaper or better than this one, and the kit
itself gets shorter as models get stronger. Judge efficiency on **exploit**
work only; explore work is judged on whether it proved the capability.

## 1. Measure (2 min)
`node .claude/kit-check.mjs --days 7` prints brief sizes and growth, skill
use from stream logs, rework, phase tags and tried vs shipped, with findings.
Then read `metrics/rounds.jsonl`, `variants.jsonl`, `ci.jsonl` (schema in
`metrics/README.md`) for the measures in `docs/agent-kit.md`.

## 2. Checklist (answer each in one line; "fine" is allowed)
- [ ] **Repeated step**: did every round do the same manual step (same
      commands, same file reads, same fix)? Script it or fold it into a tool.
- [ ] **Brief growth**: did CLAUDE.md, a skill or a brief grow? Every added line
      must have prevented a real miss. Move detail down a level (CLAUDE.md to
      skill, skill to doc) or cut it.
- [ ] **Unused skill**: a skill never named in logs, or loaded and ignored?
      Sharpen its description, merge it, or delete it.
- [ ] **Rework**: reverts, "Fix" commits, red pushes, or a LESSONS entry after a
      merge? For each: which check would have caught it before push? Add the
      check (test, audit rule, replay score), not more prose.
- [ ] **Slow loop**: push-to-live or a measurement round slower than last
      week? Find the longest wait and attack it (W1 owns tooling).
- [ ] **Fan-out yield**: tried vs shipped. All first variants winning = too
      narrow or soft judge; nothing ever shipping = variants not different or
      the bar unclear.
- [ ] **Phase drift**: explore work shipped and repeated twice, still tagged
      explore? Promote it and start measuring its cost. Exploit work burning
      more than last time? Find why.
- [ ] **Score health**: any task rising while a sibling task fell, or a sensei
      veto? Possible score-gaming; check the task bank still measures jobs.
- [ ] **Stronger model**: which steps tell the agent *how* when an outcome would
      do? Which warnings guard against mistakes no recent run made? Replace
      procedure with the outcome and the check that proves it; delete
      warnings with no miss in the last ~20 rounds (LESSONS keeps the history).
- [ ] **Loop board** (`node tools/loop/loops.mjs`): any loop flat over 3
      snapshots? Change how it decides or retire it. Slipping? Fix lane.
      At target? Raise the target. An area learning by hand? Propose a loop.
- [ ] **Stale evals** (`node .claude/skills/evals/scripts/stale.mjs`): any BROKEN or
      overdue? Fix the row or run it (skill `evals`).
- [ ] **Owner time**: did we ask the owner anything the check-in rule didn't
      require? Did he have to re-brief anyone? Fix the doc that was missing.

## 3. Act
- Small, safe fixes to files you own: make them now, `Phase: exploit`,
  commit subject starting "Kit:".
- Changes to another stream's files or to the owner-facing process: comment
  on that stream's issue, or file an idea in `docs/ideas.md` (O-n id).
- Merge duplicate LESSONS entries, and Rules lines that say the same thing
  (keep every cited id); the index stays under 5,000 bytes (`lessons.mjs --check`).

## 4. Record
Append one row to `metrics/rounds.jsonl` with `kind: "retro"` (per its README),
the kit-check numbers before and after, and the actions taken. One line in
your stream log with `skills=retro`.
