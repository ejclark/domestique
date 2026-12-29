# 0069 Scripts measure distance and movement; a fresh reader gets one plain question

- Status: accepted (the owner asked for screen evals and for the research to decide how far to go)
- Date: 2026-12-23
- Structural: test method (a browser check after each release and nightly, and what a fresh reader is given), two workflows
- Extends: 0017 (review lenses). Replaces the fresh reader's rules in lens `information-architecture`

## Context
Screens passed every check and the owner still found faults by eye. We built an exam the way model evals are built: 87 past
catches, about half set aside before any question or check was written, and old commits brought back to life so the same
screen could be judged again. Twelve questions and a set of scripts were written from the other half by people who never saw
the exam, tried once on practice screens, frozen, then scored once. One marker matched findings to catches without knowing
who wrote them.

| On 37 hidden catches | Found | Complaints on 38 screens | Complaints on the 6 liked ones |
|---|---|---|---|
| Scripts (distance, movement, way back, first screen), before the cuts | 2 | 35 | 6 |
| Twelve new questions, two readers | 10 and 9 | 47 and 54 | 5 and 5 |
| The lens's rules (six of its seven; Findable has its own script) | 17 | 137 | 22 |
| One plain question | 18 | 78 | 13 |

By kind, plain question / rules / new questions (better reader) / scripts, of how many: space 4/3/2/2 of 8; state shown 3/4/3/0 of
4; reads at a glance 3/1/1/0 of 4; together 1/1/0/0 of 3; belongs 1/1/0/0 of 3; words tell 0/1/0/0 of 3; right moment 2/1/1/0 of 3;
way back 1/1/1/0 of 2; consistency 0/1/1/0 of 2; missing 0/0/0/0 of 2; findable 1/1/0/0, hidden need 1/1/1/0 and untrue 1/1/1/0 of 1.
All of them together: 23. What nobody found is mostly priority: setup asked of everybody, a reading that takes more room than
it is worth, facts that explain each other standing apart, basics missing.

## Decision
- **The twelve questions are dropped.** They added one catch nobody else had.
- **A fresh reader gets one plain question**, two facts a screen and the pictures, no rules (the lens has the words). It fires for a
  new page or a screen laid out anew, once, with all its pictures together: starting a reader costs far more than a screen
  (about 140k tokens to start in our setup, about 2k a screen after that).
- **The lens's lines stay** for the builder's own walk: free of a second session, and not tested here.
- **Scripts stay** (`tools/layout/screen-checks.mjs`, `test/screens-today.test.js`): no tokens, about 20 s. They run after each release,
  into `CHECKS.txt` beside its pictures, and nightly as a test. Not in the release gate: there they pushed the tests past their
  five minutes and stopped a release.
  Low on the exam, but the ones kept found 10 of 34 practice catches and four faults on today's screens. `KNOWN` lists those
  four; only a new one is marked NEW, and fails the night. Two checks were cut after the exam (uneven rows, text running into a drawing), and off-centre
  numbers stay with `check.mjs`, which already had them.

## Options weighed
- Keep the questions as a comment-only layer: same cost as the plain one for fewer finds.
- Rules and plain question together: 22 of 37, for 215 complaints to read. Not worth the reading.

## Consequences
One run per reader, except the new questions: 17 against 18 is a tie; 10 against 18 is not likely to be luck. Our notes hint at 12
of the 37; without those it is 16, 13, 9 and 2 of 25, the same order. The exam is spent: scoring another idea needs new
catches, each noted with the commit it was seen on. A change that moves a part on purpose has to change the check's walk.

Dec 26, 2026: Pause makes one move on purpose, and the check knows it by its measure (`raisedBySign`): Overview's last group of numbers may
go up by the Paused sign's own 80 px, whole and only when the sign appears. `--planted` runs Pause as it is and with five faults put in.
