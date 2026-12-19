---
name: loop
description: Run one lap of the Domestique learning loop (docs/loop.md) - read the lap card, pick the top of the queue, build and evaluate it, ship, update the ledgers, and raise the bar when earned. Also the intake for owner reactions, real-ride debriefs and demos. Use for a scheduled lap tick, when the owner rates a deploy or reacts to the app, after his real ride, after a demo, or when unsure what to work on next.
---

# Loop

Outcome: each lap leaves the app measurably better or a lesson recorded, the
ledgers current, and the bar where the evidence puts it. Map: `docs/loop.md`.

## A lap
1. `npm run loop -- --headroom <0-1>` (usage left before the weekly reset).
   Read the whole card: bar checks, queue, calibration, width.
2. Take the top of **both lanes**. Fix lane: severity 3-4 and unanswered
   owner reactions are not skippable. Grow lane: at least one item every lap,
   even while fixes are open (severity blocks shipping, not exploring). One
   slice per stream by files (`stream-pickup`); an open design question goes
   to `fan-out-reconcile` at the card's width.
3. Add at least one opening from a no-friction source (`docs/loop.md`: bright
   spots, rider wishes, unused data, the owner's habits, the field) as an
   O-n idea or a P-n opportunity row, ranked.
4. Evaluate with `scored-loop`. Held-out rows keep task ids `ho-*` and their
   bank stays in the project folder (`score.mjs --bank`); held-out is the
   bank the bar counts. Every miss with severity 2+ is a row in
   `metrics/findings.jsonl` (a fix appends the same id, `status: fixed`, sha);
   every opening riders or experts name is a P-n row with `kind: opportunity`.
5. Ship by the push rule; deploy shots go on the owner's rating card.
6. Close: `node tools/metrics/rounds.mjs`, variants rows, ideas' outcome,
   LESSONS entry per miss, stream log line with `skills=loop`, and 1-3 sparks
   from the lap (`tools/loop/spark.mjs`). The card's Backlog line flags a dry
   spell (under 0.3 sparks per commit over 7 days).
7. `node tools/loop/loops.mjs --record` (a snapshot per loop), and
   `npm run loop -- --promote` if the card says earned. Past the top rung,
   hand `retro` the job of writing a harder rung.

## Owner reaction (rating tap or a remark on the app)
`node tools/loop/signal.mjs --kind rating|reaction --change <sha or feature> --verdict better|worse|neutral|mixed --basis tried|shots|none --note "<his words, short>"`.
Basis is how he formed it: tried on a device, judged from the deploy shots,
or tapped without looking. A worse or mixed one enters the next lap's queue;
when a sha answers it, `signal.mjs --resolve s-n --by <sha>`.

## Real ride debrief (after each ride he does)
1. The coordinator asks the three questions in `docs/loop.md`, word for
   word; a builder never asks them itself.
2. Log it: `signal.mjs --kind ride --verdict <his> --note "<his moment>"`.
3. If he sends the ride log (the app's download, or the FIT from Garmin),
   keep it in the project folder only; replay it privately
   (`node tools/replay/run.mjs --log <file> --mode <power|hr>`) and compare
   what the coach said with what happened.
4. Each miss becomes a finding (`source: ride`, generic words, no numbers from
   his account). Each confusing moment becomes a new scenario in the private
   held-out bank, keyed by a separate judge before any builder sees it.

## Demo (someone else rides)
Ask the owner afterwards, in one line, where they paused, asked or misread.
Log `--kind demo`; each stumble is a finding with `source: demo`.

## Never
Owner words, ride logs or real-account numbers in the repo (ADR 0003).
Creating routines or triggers: propose cadence to the coordinator.
