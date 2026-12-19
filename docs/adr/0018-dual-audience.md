# 0018 Dual audience: agents read first, people still traverse

- Status: accepted
- Date: 2026-12-19

## Context
The owner (Dec 19): most of what we build outside the UI is optimized for AI,
not humans; surfaces humans traverse should improve developer experience in
ways that work well for AI, and surfaces meant for humans should pick
solutions that equally enable AI. Many surfaces already do this unevenly:
`next.mjs` and `loops.mjs` print text and `--json`; `findings.jsonl` has
stable ids; but some tables exist only as prose or markdown, and some owner
views (deploy shots, the owner card) have no machine twin.

## Decision
- Every human-facing view of data has a structured twin an agent reads
  without scraping: `--json` on CLIs, JSONL or CSV ledgers, JSON registries
  (`metrics/loops.json`, `.claude/skills/review/lenses.json`); the view
  renders from it.
- Ids are stable and never reused (F-n, P-n, task ids, ADR numbers, lens ids);
  tools refer by id, not by position or wording.
- Text output parses: one fact per line, label before value, no meaning
  carried by colour or emoji alone, no wrapped tables.
- Docs lead with outcome and command; detail goes one level down (CLAUDE.md,
  skill, doc) within each file's budget (`kit-check`).
- The `dual-audience` review lens checks any change to docs, tools' output,
  ledgers, the kit and dashboards.

## Options weighed
- Separate human and AI copies of each doc: drift between them.
- AI-only formats (JSON everywhere): the owner and builders lose readable
  context; he is a visual, data-driven reader.
- Status quo, case by case: the principle stays implicit and erodes.

## Consequences
New tools cost a `--json` flag and a schema line. Owner surfaces (lap card,
deploy shots, pulse) gain a structured twin over time; the dual-audience lens
flags the gaps as findings, and they compete in the grow lane.
