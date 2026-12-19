# The learning loop

One loop ties every lane together. Each **lap** runs eight stations; most
already exist as tools or skills, and this page is the map. Run a lap with
the `loop` skill; the decide step is `npm run loop`.

```
        owner ideas ─┐   ┌─ our ideas (O-n, from evidence)
 owner reactions ────┤   │
 real rides, demos ──┼─▶ 1 INTAKE ─▶ 2 EVIDENCE ─▶ 3 DECIDE ─▶ 4 BUILD
 riders, metrics ────┘                 ledgers      next.mjs    variants
                                                                  │
 8 RAISE THE BAR ◀── 7 LEARN ◀── 6 SHIP ◀── 5 EVALUATE ◀──────────┘
   bar.json           ledgers     deploy +    blind panel, held-out,
   ratchets           updated     shots card  sensei veto
```

| # | Station | What happens | Tool or skill | Leaves behind |
|---|---|---|---|---|
| 1 | Intake | Owner ideas, his reactions, real rides, demos, and our own ideas come in | `idea-intake`, `absorb`, `tools/loop/signal.mjs`, ride debrief (skill `loop`) | `docs/ideas.md` rows, private signals |
| 2 | Evidence | Every source lands in a ledger, weighted by how it was formed | see the evidence ladder | `docs/ux-scores.csv`, `metrics/*.jsonl` |
| 3 | Decide | One ranked queue and the bar's state; fan-out width from usage left | `npm run loop` (`tools/loop/next.mjs`) | the lap card |
| 4 | Build | One slice per stream (by files); open design questions get competing variants | `stream-pickup`, `fan-out-reconcile` | commits, `metrics/variants.jsonl` |
| 5 | Evaluate | Blind riders on tuned and held-out banks, eyes-off, pixel, replay, expert friction; a sensei can veto score-gaming | `scored-loop` | score rows, findings |
| 6 | Ship | Push rule, CI gate, smoke, auto-rollback; before/after artifacts; a rating card to the owner | `docs/ship-safety.md`, `tools/deploy-shots/` | live site, deploy shots |
| 7 | Learn | Ledgers updated, owner reactions answered with the sha that answered them, LESSONS, ideas' fate | `tools/metrics/rounds.mjs`, `signal.mjs --resolve`, `retro` | history the next lap reads |
| 8 | Raise the bar | When a rung holds two rounds running, promote; past the top, write a harder rung | `npm run loop -- --promote`, `retro` | `metrics/bar.json` |

## Decide: the priority rule
`next.mjs` orders the queue the same way every lap, so nobody argues it:
1. An incident with no guard.
2. Open severity 4, then 3 (`metrics/findings.jsonl`): these block shipping.
3. Owner reactions marked worse or mixed that nothing has answered yet.
4. Gaps in the current rung of the bar.
5. Ideas, the owner's (I-n) and ours (O-n) in one list by rank, so they compete.

Fan-out width per open design question: `--headroom` 0-1 (usage left before
the weekly reset) gives 5, 3 or 1 variants. Explore work is not gated by cost.

## The evidence ladder
The owner is the one real tester, so his signal is scarce and strongest.
The synthetic panel is cheap and wide; it earns trust by agreeing with him.

| Weight | Source | Notes |
|---|---|---|
| 3 | Owner on the bike (`basis: ride`) | A real ride debrief. Beats everything below it. |
| 2 | Owner used it on a device (`tried`); a person watched in a demo | Demos: log where they paused, asked or misread. |
| 1 | Owner judged from deploy shots (`shots`) | The rating card's artifact. |
| 0.5 | Owner rated without looking (`none`) | Kept, but barely counts. |
| panel | Blind riders, held-out bank | Unseen scenarios; keys written first by a separate judge. |
| panel | Blind riders, tuned bank; expert friction; eyes-off; pixel | Tuned keys drift toward the screen; read answers, not just %. |
| check | Replay, `evidence.mjs`, audit, nightly ghost test | Machine checks catch regressions, never prove a rider gets it. |

**Calibration.** `next.mjs` compares each owner verdict with what the panel
shipped. When he says worse and the panel said better, the panel is wrong
for him: re-brief the personas or fix the keys, and log a finding. His
reaction is not overruled by riders; it can be questioned only by his own
later reaction on the bike.

## Intake from real rides and demos
The coordinator asks the owner these three after each real ride, in one
message, word for word, and logs his answer with `signal.mjs --kind ride`:
1. "How did that ride feel next to your last one: better, worse, about the same, or mixed?"
2. "Was there one moment it confused or annoyed you? Just the moment is enough."
3. "Did the coach say anything that was wrong?"

- **Real ride** (`loop` skill, ride debrief): the three questions above to the
  owner, his ride log replayed privately (`tools/replay/run.mjs --log`), each
  miss becomes a finding, and each confusing moment becomes a new scenario in
  the private held-out bank. Every real ride grows the unseen test set.
- **Demo** (someone else rides): the owner's notes or a watcher's, logged as
  `kind: demo` signals; each stumble becomes a finding with `source: demo`.

## The bar ratchets
`metrics/bar.json` holds rungs: Ride-ready, Unseen, Real road, Effortless.
Each carries the checks below it. A rung is reached when every check holds
now and at the previous round; then the next rung is the bar. Targets are
never lowered and rungs never deleted except by an ADR. Past the top rung the
retro adds a harder one (candidates: minutes from open to riding, the
owner's enjoyment tap, confusing moments per real ride, time on task).

## Cadence
- **Event-driven** (no polling): an idea, a rating tap, a real ride, a demo,
  a deploy. Each runs the matching intake right away.
- **Lap tick**: a scheduled run of the `loop` skill while usage remains.
- **Weekly**: retro plus a bar check, and a wide fan-out before the usage
  reset so nothing is left unspent.
Routines are set by the coordinator, never by a builder.

## Where the owner steps in
Drop ideas in any words; tap Better / Worse / Neutral / Mixed on a deploy card
(it carries the artifact to judge); answer three questions after a real ride;
react to roadmap check-ins at the epic level. He gets back deploy cards,
the owner lap card (`npm run loop -- --owner`) at check-ins, and only the
decisions the check-in rule in `CLAUDE.md` reserves for him.

## Ledgers
| Ledger | Public? | Written by |
|---|---|---|
| `docs/ux-scores.csv`, `docs/eyes-off-scores.csv` | repo | `score.mjs` |
| `metrics/rounds.jsonl` | repo | `rounds.mjs`, at the close of every round |
| `metrics/findings.jsonl` | repo, generic words only | whoever reads the misses (schema: `metrics/README.md`) |
| `metrics/variants.jsonl`, `incidents.jsonl`, `ci.jsonl` | repo | see `metrics/README.md` |
| `metrics/bar.json` | repo | `next.mjs --promote`, retro |
| owner signals, ride logs, held-out bank | project folder only (ADR 0003) | `signal.mjs`, the ride debrief |
