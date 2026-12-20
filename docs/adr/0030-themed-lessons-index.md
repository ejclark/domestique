# 0030 Themed Rules index for LESSONS.md

Status: accepted (Dec 20, 2026)

## Context
The Rules index at the top of LESSONS.md held one line per lesson. Every builder reads it at start (CLAUDE.md, brief.mjs), so it grew about 90 bytes per lesson against a builder start-load budget that only ratchets down (ADR 0023): at 86 lessons the builder start load was 17,994 of 18,000 bytes.

## Decision
Lessons get stable ids (`N. Title`). The Rules index groups merged rule lines under a few themes, each line citing the entries it comes from (`[4, 10]`). `tools/kit/lessons.mjs --check` requires every entry to be cited, every citation to exist, no duplicate ids, and the index under 5,000 bytes. Adding a lesson: write the entry, then add its rule to the matching theme, merging with a line that already says the same thing.

## Consequences
The index stays bounded (6,797 to 4,493 bytes; builder start load 15,696 bytes) while every lesson stays reachable by id; archiving keeps ids. Merging needs judgment, so a merged line can blur two rules: the retro checks merges, and the entry text stays the source.
