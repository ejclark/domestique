---
name: review
description: Get a Domestique change read by someone who didn't build it, before it ships. A script says whether this change needs that and which expert checklists fit; one fresh helper reads the diff with all of them. Use before every push or pull request that touches more than LESSONS or a spark, when tools/loop/reviewers.mjs asks for a fresh reader, and before acting on a roadmap or scope plan.
---

# Review

Outcome: a fault that matters is found by a fresh pair of eyes before a rider or the next builder meets it. You can't be
that for your own change: fresh readers sent back 19 of 23 changes, builders almost none of their own (ADR 0017).

1. **Ask the script**: `node tools/loop/reviewers.mjs` (your branch and uncommitted work; `--files a,b --created b` for named files). No reader
   needed? Ship. The tests are the check there, so don't review it yourself for the record.
2. **One reader, once per push**, not per commit or lens (about 200k tokens each): start agent `reviewer` with the commit range and every lens named. It gets
   no summary of what you think is right. Can't start one? Hand back the script's answer and don't push; in a draft pull request, put it in the text.
   A new page also gets the one plain question under `information-architecture` in `lenses.md`, from a reader who sees only its pictures (ADR 0069).
3. **Act**: fix severity 3-4 before pushing, fix or spark 1-2. Severities 0-4 are the riders' scale; a fresh reader's 3 is `open` (ADR 0015).
   Append each to `metrics/findings.jsonl`: `{"id": "F-n", "at", "where", "severity", "stream", "source": "review", "reviewer": "<lens>", "sha", "status", "note"}`.
   One re-read only if the fix changed the design.
4. **Log once, after the push, with the pushed sha** (a fix or a rebase changes it), every lens read, clean ones too, since they are the
   denominator: `tools/kit/close.mjs --read architect:changes,data:pass --raised F-60`. No close-out? `node tools/loop/reviewers.mjs --log <lens>
   --sha <pushed> --verdict pass|changes [--raised F-60] --independent`. Never both.

A plan or a cut in scope gets a reader whatever the script says: give the reader `--files docs/vision.md --show` (the product lens) and the plan.
Triggers are data in `lenses.json`, checklists in `lenses.md`. Change a trigger when a fault got past it, or when under a third of 20 changes read needed anything (`research.mjs`).
