# 0007 Shared base plus product lines, in one app

- Status: accepted (the owner, 2026-12-19: one one-stop-shop app)
- Date: 2026-12-19

## Context
The owner's goals reach past the ride: build muscle, lean out, keep it fun,
with lifting at home and meal planning as overlapping needs. He left product
boundaries to us and expects several product lines. On Dec 19 he chose the
scope: training as a whole, in one one-stop-shop app.

## Decision
**One app**: one site, one install, one nav, one deploy, one brand and
voice. Under it, one shared base and four product lines.

- **Shared base**: data (Garmin via intervals.icu, ADR 0004), goals,
  settings, one way to hear from the owner (signals, ratings, ride debriefs;
  `docs/loop.md`), one voice and brand, and the test and ship kit.
- **Lines**, in this order: Ride coach and Recovery (readiness, which feeds
  the rest) first, then Strength (home equipment, between-sets coach), then
  Fuel (meals, budget, list, delivery; every order needs the owner's yes).

### How lines live inside one app
| Piece | Shared base | Each line |
|---|---|---|
| Code | line-neutral modules in `src/` (data, goals, settings, voice, sensors, brand parts) | its own modules and screen, named for the line (`strength.html`, `st-` classes) |
| Tests | contract and data tests; one e2e run and one audit | its own acceptance file (`test/acceptance/<line>.test.js`), task bank and loop number (`metrics/loops.json`) |
| Nav | one home that says what today calls for (readiness first) and links each line | a line's screen links back home; a line never reads another line's screens |
| Deploy | one push rule, one CI gate, one smoke, one rollback (ADR 0001) | nothing of its own |
| Data | one store of goals and history | reads the base, writes only its own records |

A line in explore stays an unlinked page (`strength.html`) so the linked
app stays demo-safe; it joins the nav once its loop has a number and its
tasks pass the bar.

## Options weighed
- Ride coach only: misses goals the owner named.
- Separate apps and repos per line: duplicates data, brand and ship kit; the
  owner asked for one place.
- One app with no line boundaries: ownership and tests blur as it grows.

## Consequences
Data code must stay line-neutral. The one nav and the readiness home are
new shared work, and each line joining it is a structural change for this
record. Channels and streams map to lines when the owner reacts to that
proposal; one app holds either way.
