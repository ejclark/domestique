---
name: review
description: Expert review gate for any Domestique change before it ships - a file-based router names which lenses the diff needs (UX researcher, principal architect, systems, data structures, product manager, information architect, accessibility, security and privacy, performance, dual-audience), you walk only their checklists, log findings in the rider severity format, and log each review so we can measure which reviewers catch real problems. Use before every push that touches more than LESSONS or a spark, and when planning roadmap, scope or sequencing (product lens).
---

# Review

Outcome: a change ships only after the experts it concerns have looked at it,
at the cost of their checklists alone, and the log shows which experts earn
their place. Why this form: ADR 0017.

## 1. Route (free, deterministic)
`node tools/loop/reviewers.mjs` names the lenses for your branch vs
`origin/main` plus uncommitted work (`--files a,b` for a plan; `--json` for
agents). Triggers live in `lenses.json` (paths, added-line patterns, areas
spanned), so a new rule is data, not prose.

## 2. Walk
`reviewers.mjs --show` prints only the needed sections of `lenses.md`. Answer
each item for this change; a "no" is a finding.
- **Walk it yourself** (most lenses): the pusher answers, in one pass. Not on a lifting-only change (ADR 0113): the router says
  "on the bench", and sends saved data, sign-in, private details, pain and safety to a fresh reader; one change in ten is walked anyway.
- **Independent** (the router says which files): someone who didn't build the
  change. The orchestrator spawns agent `reviewer` with the lens id, the diff
  and the section; a builder without the Agent tool reports
  "needs independent <lens> review: <files>" and stops before pushing those.

## 3. Findings (same ledger, same scale as riders)
Append to `metrics/findings.jsonl`: `{"id": "F-n", "at", "task": null or a
task id, "where", "severity": 0-4, "heuristic": optional, "stream",
"source": "review", "reviewer": "<lens id>", "sha", "status", "note"}`.
Severity 4 is `open`; a severity 3 from one reviewer walking alone is
`candidate`; an independent reviewer's 3 is `open` (ADR 0015). Fix 3-4 before
pushing; fix or spark 1-2. Openings go in as sparks (`tools/loop/spark.mjs
--source review`).

## 4. Log the review (this is the measurement)
`node tools/loop/reviewers.mjs --log <lens> --sha <short> --verdict pass|changes [--raised F-60,F-61] [--independent]`
one line per lens walked, even a clean pass: passes are the denominator.
The lap card's Reviewers line (from `tools/loop/research.mjs`) counts per lens:
reviews, raised, real (later fixed, verified or confirmed), noise (wontfix).
The retro cuts or sharpens a lens whose precision stays low or that never
raises anything in 20 reviews, and adds a lens when escapes cluster in an area
no lens covers.

## 5. Product lens on plans, not only diffs
Roadmap check-ins, scope cuts, sequencing across streams and the ranked
backlog: walk `## product` on the plan (`reviewers.mjs --files docs/vision.md --show` prints it), and
put cuts and deferrals in as sparks so nothing is silently dropped.
