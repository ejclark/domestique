---
name: review
description: Expert review gate for any Domestique change before it ships - a file-based router names which lenses the diff needs (UX researcher, principal architect, systems, data structures, product manager, information architect, accessibility, security and privacy, performance, dual-audience), you walk only their checklists, log findings in the rider severity format, and log each review so we can measure which reviewers catch real problems. Use before every push that touches more than LESSONS or a spark, and when planning roadmap, scope or sequencing (product lens).
---

# Review

Outcome: a change ships only after the experts it concerns have looked at it,
at the cost of their checklists alone. Why this form: ADR 0017.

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

## 3. What you found (same scale as riders)
Fix a 3 or 4 before pushing. Fix a 1 or 2 now, or open a GitHub issue if it is real and not yours to touch, or let it go. The pull
request's own text says which lenses looked and what each said, a clean pass included. No ledger, no log (ADR 0117).

## 4. Product lens on plans, not only diffs
Roadmap check-ins, scope cuts, sequencing across streams and the ranked
backlog: walk `## product` on the plan (`reviewers.mjs --files docs/vision.md --show` prints it), and
say in the plan what is cut or put off, so nothing is silently dropped.
