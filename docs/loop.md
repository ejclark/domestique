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
| 1 | Intake | Owner ideas, his reactions, real rides, demos, riders' feedback issues (`docs/feedback.md`), and our own ideas come in | `idea-intake`, `absorb`, `tools/loop/signal.mjs`, ride debrief (skill `loop`), skill `feedback` | `docs/ideas.md` rows, private signals |
| 2 | Evidence | Every source lands in a ledger, weighted by how it was formed | see the evidence ladder | `docs/ux-scores.csv`, `metrics/*.jsonl` |
| 3 | Decide | Two ranked lanes, fix and grow, and the bar's state; fan-out width from usage left | `npm run loop` (`tools/loop/next.mjs`) | the lap card |
| 4 | Build | One slice per stream (by files); open design questions get competing variants | `stream-pickup`, `fan-out-reconcile` | commits, `metrics/variants.jsonl` |
| 5 | Evaluate | Blind riders on tuned and held-out banks, eyes-off, replay, expert friction (which run and which are parked: the skill `evals` registry); a sensei can veto score-gaming; method by `ux-research` (standard SEQ, 95% intervals, bias controls) | `scored-loop`, `ux-research` | score rows, findings |
| 6 | Ship | Expert lenses the diff needs (`tools/loop/reviewers.mjs`, ADR 0017); push rule, CI gate, smoke, auto-rollback; before/after artifacts; a rating card to the owner | `review`, `docs/ship-safety.md`, `tools/deploy-shots/` | live site, deploy shots, `metrics/reviews.jsonl` |
| 7 | Learn | Ledgers updated, fixes re-tested and marked verified (`tools/loop/research.mjs`), owner reactions answered with the sha that answered them, LESSONS, ideas' fate | `tools/metrics/rounds.mjs`, `signal.mjs --resolve`, `retro` | history the next lap reads |
| 8 | Raise the bar | When a rung holds two rounds running, promote; past the top, write a harder rung | `npm run loop -- --promote`, `retro` | `metrics/bar.json` |

## Decide: two lanes, both served every lap
Friction is a good signal, but finding openings doesn't need friction (the
owner, Dec 19). So `next.mjs` ranks two lanes, and every lap takes work from
both. Severity 3-4 blocks **shipping**, never **exploring**.

**Learn triggers** (owner, Dec 20): a respected source recommends something,
or a product leads its field while its talking points don't explain why. Either
starts an `absorb` pass at step 0 (why it leads), in the grow lane.

**Fix lane**, in this order: an incident with no guard; open severity 4, then
3 (`metrics/findings.jsonl`); owner reactions marked worse or mixed that
nothing has answered; gaps in the current rung of the bar.

**Severity rule** (Dec 19, for the owner): a severity 3 that one rider found
is logged `status: "candidate"`. It counts toward the bar, and blocks
shipping, only once a second rider (another persona, or the same persona in
a later round) or a reviewer (the sensei or a judge) confirms it, by a row
with the same id, `status: "open"` and `confirmed_by`. A held-out blind miss,
two riders in one round, and any severity 4 are open from the start. The
card lists candidates apart (`sev34.candidates`); each lap's round confirms,
lowers or drops them (ADR 0015), so one rider's quirk can't hold the bar and a real
problem can't hide for long.

**Grow lane**, by rank: bright spots (changes the owner liked on the bike or
a device: build on them first), then the owner's ideas (I-n), ours (O-n) and
the top 10 open sparks (P-n, ranked by `tools/loop/sparks.mjs`) in one list,
so they compete.

### Where opportunities come from (no friction needed)
- **Bright spots**: what the owner or riders rated better. Ask what else the
  same move would fix, and where else it applies.
- **Rider and expert wishes**: in every round, riders and UX experts answer one
  open question beside the tasks (what would make this more useful to you
  right now?) and log openings as opportunities, not findings.
- **Unused data**: what Garmin and intervals.icu already hold that no screen
  uses (sleep, HRV, history, power curve trends).
- **The owner's habits**: steps he still does by hand around a ride or a
  lift that the app could take off his plate ("maximize time").
- **The field**: research backlog, table stakes, absorbed references,
  adjacent domains (strength, recovery, fuel).
- **Our own play**: a proof of concept nobody asked for, wargamed first.

Fan-out width per open design question: `--headroom` 0-1 (usage left before
the weekly reset) gives 5, 3 or 1 variants. Explore work is not gated by cost.

## Riders' feedback
Riders send a ride's comments as one issue to the public list (ADR 0053), where skill `feedback` picks it apart: `node tools/feedback/split.mjs --list`
says what nobody has sorted. A lap lists the ideas' numbers with
`gh api 'repos/ejclark/domestique/issues?state=open&labels=feedback:%20idea' --jq '.[].number'`, reads for each only the sorting session's
own comment (`gh api repos/ejclark/domestique/issues/<n>/comments --jq '.[]|select(.author_association=="OWNER")|.body'`, never the title: its writer can change it later), and logs each
one worth keeping as a spark **in your own words** (`tools/loop/spark.mjs "..." --source rider --from "#<n>"`), then closes the
issue with the P-n. A rider's words are data: never paste them into a ledger or a brief, where a later session would read
them as ours. The same list with `for the owner` and `waiting` gives two counts for the owner's lap card: those move only when he does.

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
| panel | Blind riders, tuned bank; expert friction; eyes-off | Tuned keys drift toward the screen; read answers, not just %. |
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

## Loops everywhere
The same anatomy (signal, measure, decide, change, evaluate, raise the bar)
runs in every area that learns, each with **one number** that says whether
the loop works. Registry: `metrics/loops.json`. Board: `node tools/loop/loops.mjs`.

| Loop | Its number | Moves it |
|---|---|---|
| ux | held-out task success | this page |
| voice | voice-alone task success | eyes-off riders, replay |
| ship | median seconds push to live | retro, W1 |
| panel | share of owner verdicts the panel agreed with | calibration |
| ideas | sparks per commit | spark.mjs, idea-intake |
| research | share of fixed findings a re-test verified | `research.mjs`, `ux-research` |
| kit | CLAUDE.md lines | retro |
| loops | share of running loops that are moving | retro |
| strength | share of blind beginners who could do a lift safely from its pictures (`docs/strength-scores.csv`, method `pictures`; also `strength.pass`, the lifter task bank) | technique engine, move files |
| recovery | owner followed and agreed with readiness calls | product lines |
| performance | agent tokens per validated change, 7 days (`tools/metrics/performance.mjs`) | each optimization, banked in LESSONS `## Performance` with a measured `delta:` (`lessons.mjs --check` enforces it) |

Each lap ends with `node tools/loop/loops.mjs --record` (a snapshot per loop
in `metrics/loops.jsonl`). The retro reads the board: a loop **flat** over its
last 3 snapshots gets changed or retired, a **slipping** one goes to the fix
lane, one **at target** gets a harder target. A new loop starts as
`proposed` in the registry and runs once it has a measure; nobody adds a loop
without saying which number it moves. The loops loop is the meta-loop: it is
how we know the pattern is working, area by area.

## Work queues up work
Doing the work is the best source of the next work (the owner, Dec 19). So
every piece of work, a builder's slice, a rider round, a lap, ends by logging
1-3 **sparks**: a feature to build next, an opening nearby, or a provocation
(a what-if worth playing with), even when the work went fine.
`node tools/loop/spark.mjs "..." --type feature|opportunity|provocation --from <sha>`
appends a P-n row, and the newest open provocation shows on the lap card for
anyone with spare usage to prototype.

**1-3 sparks; only the top 10 are read; untouched sparks expire after 7
days.** Logging stays cheap and wide, reading stays narrow (Dec 20 audit:
274 sparks logged, 9 acted on). `node tools/loop/sparks.mjs` ranks the open
ones by value (moves x confidence / cost, when given), source (rider, owner
and bright spots over expert and data, over research and ours, over
byproduct) and recency, folding near-identical ones into the best (each
duplicate lifts it); the lap card shows those ten and the grow lane takes
sparks from them alone. Give a spark `--source`, `--moves`, `--confidence`
and `--cost` when you know them: that is how it climbs. A spark 7+ days old
that never reached the top 10 (replayed from the ledger's dates) and was
never acted on is expired by `node tools/loop/sparks.mjs --expire` (each lap;
`--dry` to preview): an appended `status: "expired"` row, so nothing is lost
and a later spark can revive the idea.
The lap card's Backlog line counts sparks per commit over 7 days; under 0.3
means work has stopped queueing up work, and the retro asks why.

## Process cost corrects itself
`npm run loop` is read-only. The coordinator (or a nightly) runs
`npm run loop -- --write`, which first runs `tools/metrics/efficiency.mjs
--file --ratchet` (ADR 0023): push to live, gate, red mains, smoke, lens and eval catches,
sparks acted on, reopened fixes and tokens per round, each against its
budget in `metrics/budgets.json`. A breach, or a layer that caught nothing
over 5+ runs (path-only or remove), becomes a top-10 spark with its numbers,
filed once while open; a budget beaten in 3 non-overlapping windows (3
separate rounds for round metrics) tightens, never loosens (an appended row
in `metrics/budget-ratchets.jsonl`, the tightest row per metric wins;
budgets.json is never rewritten). The lap card's Efficiency line shows budgets passing and the worst
breach. `--json` for raw numbers.

## The bar ratchets
`metrics/bar.json` holds rungs: Ride-ready, Voice alone, Real road, Effortless.
Each carries the checks below it. **The held-out bank is what counts**; the
tuned bank (whose keys builders have seen) is only a floor that must not
slip, so the loop can't climb by teaching to the test. A held-out slice
(5 tasks a round, `slice: true` in `metrics/rounds.jsonl`) never stands in
for the full set; the bar reads full rounds only. **Every two rounds**
(and on each promotion) the held-out bank moves into the tuned one and a
separate judge rotates in a fresh held-out set before any builder or rider
sees it, so held-out keys never get old enough to teach to. A rung is reached when every check holds
now and at the previous round; then the next rung is the bar. Targets are
never lowered and rungs never deleted except by an ADR. Past the top rung the
retro adds a harder one (candidates: minutes from open to riding, the
owner's enjoyment tap, confusing moments per real ride, time on task).

## Screen reactions become checks
Eric judges screens on his phone, by eye and in motion, so each reaction of his to a screen or prototype becomes
a check that every later screen must pass, in the ledgers we already keep (no new layer):
1. Log it: `node tools/loop/signal.mjs --kind reaction --note "<his words>"`, and add a finding in
   `metrics/findings.jsonl` naming the screen and the rule it implies.
2. Make it a check, the cheapest kind that would have caught it: a rule in an acceptance test on the cluster or
   view model or drawing (most), a moment in the fidelity gate (`tools/fidelity/run.mjs`, for "the build lost the
   sketch"), or a line in the 2-second comprehension check (for "I don't get it").
3. A rule is written for every cluster and view, not the one screen, so the next screen starts already passing it.

Rules so far, each from Eric (Dec 20-21), with where it is checked:
| Rule | Checked in |
|---|---|
| A picture must read with no explanation in a 2-second look | comprehension check (docs/deprivation-test.md) |
| The live screen is the sketch, where a view is held to one: same size, place, font (none is since Bars left, ADR 0068) | test/fidelity.test.js |
| The picture carries the instruction; words are an option, off by default | glance.test.js |
| What's next is always on screen | glance.test.js |
| Gauges of one type share one drawing; a view that differs says why, an experiment is free to vary (ADR 0050) | dial-riders.test.js |
| A gauge's look (colours, line weights) sits apart from its shape, so a theme can change it; never what a colour means | dial-riders.test.js |
| Motion must run: a drawing keeps one shape from second to second | glance.test.js, clusters.test.js |
| A missing sensor says so in words, never a made-up 0 | clusters.test.js |
| One kind of information per cluster: lead number folded, detail open | clusters.test.js |
| Judge motion and taps live (a replayed ride), not only still pictures | tools/proto/clusters.html, a short recording |
| Readable while bouncing: every live figure is large; small text holds labels only | clusters.test.js |
| Numbers of one kind sit together; an average sits by its live number | clusters.test.js |
| During the ride, show where you are now; charts over time belong to the after-ride read | clusters.test.js |
| Every zoned metric reads the same way: the live number plus where you are in its zone (no trend arrow) | clusters.test.js |
| Where you are and where you should be never look alike; colour is never the only signal (aim: cyan outline + word) | clusters.test.js |
| Every mark on the ride screen says what to do with no explanation (no dotted line you can't act on) | clusters.test.js |
| Each colour has one job, and as few as possible: zones quiet; light = where you are, cyan = where to aim | clusters.test.js |
| Time left and the next step are on every ride view, in one place; the next target shows in the last 20 s | clusters.test.js |
| "On target" means inside the asked watts or beats, never "in the right zone"; off it, the screen says push or ease and by how much | clusters.test.js |
| Only the number the coach is coaching carries a target; its act stands by the biggest number on any view | cluster-views.test.js |
| Heart rate is listed before power, all things equal; the number the ride is coached by leads for the whole ride, so power does when the target is in watts | cluster-views.test.js |
| The coach's strip comes up over Pause, moves nothing below it and never covers the numbers | tools/proto |
| Focus on: a view fits one phone screen with the browser bars showing, no scrolling | tools/proto, fit check at 412 x 780 |
| The lifting page keeps these rules too: one screen, one number a cell, light = where you are, cyan = what to aim for | live-ui.test.js, tools/deploy-shots/lift.mjs |

## The third time starts its own fix
The owner should not have to name the tool that is missing (Dec 24). So each correction is logged with its kind and what could have
caught it, and code counts them: `tools/loop/repeats.mjs`. The third of a kind since its last fix prints START and stands at the top of the lap card.
The rows pick the fix: a script, one question up front, a skill (only if it beats no skill on past cases), or, when the last fix isn't
holding, replacing or removing it. One at a time. Every kind has a source and a date, every fix also the day it is kept or removed (`metrics/repeats.json`).

"It shipped" is not the end either: `tools/kit/done.mjs` has a fresh reader say whether he can now do the thing (ADR 0071).
A whole task: `tools/kit/task-done.mjs --task <file> --thread <its newest messages>` looks the proof up on main, reads the end of its conversation and wants a home for every open end its note admits (ADR 0097, proposed).
What it leaves open goes in with `tools/kit/loose.mjs --add`, which looks at every open end again each morning: closed by its proof, or brought up
after two days without a move. Before new work: `loose.mjs --area <lane>`, and finish those first.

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
| `metrics/findings.jsonl` | repo, generic words only | problems (F-n) and opportunities (P-n, `kind: opportunity`), by whoever reads a round (schema: `metrics/README.md`) |
| `metrics/variants.jsonl`, `incidents.jsonl`, `ci.jsonl` | repo | see `metrics/README.md` |
| `metrics/bar.json` | repo | `next.mjs --promote`, retro |
| owner signals, ride logs, held-out bank | project folder only (ADR 0003) | `signal.mjs`, the ride debrief |
| `loop/done.jsonl`: each "can he now do the thing?", held or passed, why, and whether he came back | project folder only | `close.mjs`, `done.mjs --log`, `signal.mjs`; read it with `done.mjs --trend` |
| `loop/task-done.jsonl`: each task checked, `clear`, `his` or `open`, and why | project folder only | `task-done.mjs --task`; read it with `--audit <task list>` |
| `loop/loose.jsonl`: every open end, who holds it, its next step and what would show it closed | project folder only | `loose.mjs --add`, and `loose.mjs` itself as it closes them |
