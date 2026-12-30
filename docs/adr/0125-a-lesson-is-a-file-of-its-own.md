# 0125. A lesson is a file of its own

- Status: accepted (Dec 30: finished work must never wait for other finished work)
- Goes on from: ADR 0030 (the themed index), 0119

## Context
Every pull request added its lesson at the end of `LESSONS.md` and its number to a rule line in the index. So every merge made all other open ones clash, join by hand, renumber, and run about ten minutes of
checks again. In one night one fix lost its place four times.

## Decision
- A new lesson is `docs/lessons/<name>.md`: a title with its date, what happened, one line `Rule: ...` of 300 bytes at most. The name is its id. Nothing shared is edited for it.
- `node tools/kit/lessons.mjs --rules` prints the index and the new files' rules together: that is what is read before the first edit.
- `LESSONS.md` keeps its numbered entries and its index, and takes no more after 250. `--check`, which already blocks a release, holds the form of both.

## Not chosen
- `merge=union`: GitHub doesn't follow it, so the clash stays where it hurts.
- An index file built by script: one more shared file that every change rewrites.
- Moving the old 245 out too: much moved for no clash saved.

## Still clashing
`metrics/critic.jsonl` (two changes to the same judged page) and the table in `docs/adr/README.md` (two new decisions). The first also guards something: a page two changes met on has to be walked again.
