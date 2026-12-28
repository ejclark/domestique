---
name: idea-intake
description: The owner drops a raw idea about Domestique (in any words, any channel). Capture it verbatim in docs/ideas.md with an id, extract the construct behind his example, add variants and one competing idea of our own, wargame, score, and slot it into the owning stream as an issue. Use whenever the owner suggests a feature, change or direction. References (screenshots, other apps, videos, articles) go through the absorb skill first.
---

# Idea intake

Outcome: every owner idea is captured within minutes, competes fairly with
our own ideas, and lands in a stream's queue (or is dropped with a reason),
without asking him questions. He sees epics move, not ideas.

## 1. Capture (no questions back)
Append to `docs/ideas.md` under Ideas: next id (I-n), date, his words
verbatim in quotes, where he said it. Ack in one line. If he gave an
example or reference (a product, screenshot, video, article), run `absorb`
on it and link the result.

## 2. Shape: the construct, not the example
His examples are constructs to extract, not specs. Write in one sentence the
rider job or principle the example stands for (why would he want this?).
Then 1-2 variants that serve the same construct differently, plus **one
competing idea of our own** (an O-n id, also in the file) that solves the
construct another way or argues the opposite. Ours compete with his on
equal terms.

## 3. Wargame each (one line per failure, kept in the file)
- Principles (`CLAUDE.md`): humans first, purpose per visual, sourced, voice
  vs screen, simple not bland.
- Personas: new rider, owner (data-led), fading rider; mid-ride vs after.
- Brand rubric (`docs/brand-rubric.md`): which criterion it raises or lowers;
  does it add an asset (sprawl) or strengthen a core one?
- What it would cost the screen (what gets displaced or buried).

## 4. Score
Rank = expected movement (task-success points or ease, on named task ids)
x confidence (0.2-1) / cost (S=1, M=3, L=8). Phase: explore if the capability
is new. A sensei veto applies to anything that would game the score.

## 5. Slot
Owning stream = the one that owns the files. An idea spanning streams is cut
into one slice per stream. Create or update the issue:
`gh issue create --repo ejclark/domestique --title "<I-n> <short>" --label "flow: queued" --body "<construct, tasks it moves, rank, link to docs/ideas.md>"`
(or comment on the stream issue if it's small). Note the issue in the row.
Risky changes ship as an experiment first: off until switched on in Settings, Experiments (`src/lab-state.js`, ADR 0068),
with what it has to prove and by when.

## 6. Close the loop
When the stream proves it, update the row: kept, changed (how), or dropped
(the data that said so). Report to the owner at the epic level only.

## Check in with the owner only when
the idea would change his goal; it costs money or needs an account; it
conflicts with his principles or another of his ideas; or data says drop
something he asked for. Otherwise decide and move.
