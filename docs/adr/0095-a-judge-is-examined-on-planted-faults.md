# 0095 A judge is examined on faults we planted, beside the real ones

- Status: proposed
- Date: 2026-12-25

## Context
Our judges are scored on what the owner caught. That shows which of his catches they miss, not which kinds of fault nobody has
met yet, and there are few of his catches to learn from.

## Decision
- `tools/plant` damages good screens, clips and whole workouts by script, with the answers kept apart, a third of the kinds held back by
  name, clean copies, and bait for the matcher.
- For each kind that slips through, the cheapest fix comes first: plain code, then a question, then another view of the material.
- A planted score always stands beside the score on real catches. It can add a question to a judge; it can't replace one or
  overrule a real catch.

## Consequences
- We learn a blind spot before a person meets it, for the cost of the readers alone.
- What is easy to plant is not what annoys people most: on real catches the questions that won here scored lower than the judge
  we had. That is why the two scores are never mixed.
- Faults have to be checked by eye. Three of ours could not be seen, or were never drawn, and first counted against the judge.

## Alternatives
- Only real catches: truest, but few, and used up once a question is written from them.
- Asking a reader to invent faults: costs tokens for each, and plants what readers already think of.
