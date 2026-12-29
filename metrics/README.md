# metrics/

Raw, append-only JSONL that agents read before planning. One JSON object per
line; never edit or delete a line, only append. Readers sort by time. CI
never writes here (it would collide with builders): agents run the pullers
and commit the new lines with their work. `pulse.html` charts these files.

| File | Written by | One line is |
|---|---|---|
| `ci.jsonl` | `node tools/metrics/pull.mjs` | one settled run of test-and-deploy on main |
| `rounds.jsonl` | `node tools/metrics/rounds.mjs` | one UX round from `docs/ux-scores.csv` |
| `round-cost.jsonl` | `node tools/metrics/round-cost.mjs` | agents and tokens one part of a UX round cost |
| `agent-cost.jsonl` | `node tools/metrics/agent-cost.mjs`, by the session that spawned the agent | tokens (and time) one agent run or batch cost, any kind |
| `variants.jsonl` | the agent that tried it, by hand | one variant of a change, tried or shipped |
| `findings.jsonl` | whoever reads a round's misses, by hand | one usability finding, or a later status change to it |
| `bar.json` | `tools/loop/next.mjs --promote`, retro | the ratcheting bar (not JSONL; `docs/loop.md`) |
| `loops.json` | retro, by hand | registry of every learning loop and its one number (not JSONL) |
| `loops.jsonl` | `node tools/loop/loops.mjs --record`, each lap | `{at, loop, value}`: one loop's number at one lap |
| `reviews.jsonl` | `node tools/loop/reviewers.mjs --log`, per lens walked | one expert review of one change (ADR 0017) |
| `repeats.json` | by hand, with the fix it records | kinds of miss the owner had to point out, the one question each puts in the next briefs (`ask`; does it help: `repeats.mjs --told`), and the fix each has; counts are private (`tools/loop/repeats.mjs`) |
| `evals.jsonl` | `node tools/evals/run.mjs --record` | one eval case's score at one commit (ADR 0020) |
| `efficiency.jsonl` | `node tools/metrics/efficiency.mjs --file` (`npm run loop -- --write`: coordinator or nightly) | one run of the process-cost audit against its budgets (ADR 0023) |
| `budgets.json` | seeded by hand; never rewritten by scripts | one budget per process metric (not JSONL); ratchets apply on top |
| `budget-ratchets.jsonl` | `efficiency.mjs --ratchet` (`npm run loop -- --write`) | one tightened budget `{at, metric, from, to, by}`; the tightest row per metric is its budget (union merge leaves no order); `metric\|from` is unique (`tools/ci/ledgers.mjs`) |
| `focus.json` | the coordinator, at the owner's word | product-line focus: demoted-line items rank below the lead line until `until` (`tools/loop/focus.mjs`; not JSONL) |

## ci.jsonl
`run_id`, `sha` (7), `kind` (`push` · `rollback` · `drill` · `manual`),
`deployed_sha` (what went live; differs for a rollback), `pushed_at` (run
created ≈ push), `live_at` (Pages deploy finished; for a `batched` push, the
later run that shipped it; null if it never went live or was reverted),
`push_to_live_s`, `verified_s` (push to smoke pass), `conclusion`,
`red_minutes` (on the run that turned main red: until main was green again),
`smoke` (`pass` · `fail` · `none` before the smoke check existed),
`reverted` (auto-revert put the last green back), `docs_only` (tested; deploy
skipped because only docs, metrics, kit or Markdown changed, ADR 0009), `batched` (cancelled or
superseded; shipped by a later run), `queue_s` (push to first job start),
`step_s` (seconds per step name; of parts side by side, the longer).

A row lands only once settled: a cancelled push waits for the run that
shipped it, a red run for the run that turned main green.

## rounds.jsonl
`round` (`date|commit|method`, plus `|heldout` or `|heldout-vN` (v2, v3, ...) for held-out rows), `date`,
`commit`, `method` (`blind` · `screen`; `blind-panel` score rows fold in as `blind`), `bank` (`tuned` · `heldout`: task ids
`ho-*` fold into their own row so the two scores never blend), `tasks`, `pass_rate` (0-1), `pass_ci95` (`[lo, hi]`, 95% adjusted Wald,
`tools/ux-eval/stats.mjs`; rows from Dec 19 on), `seq_mean` (Single Ease Question,
1-7, null if not asked), `scale` (`seq` standard wording, `legacy` our older
"how easy was it to find" wording; absent where not asked or unknown), `slice`
(`true` when the round scored fewer distinct tasks than its bank holds, with
`slice_of`: the bank's size; a slice score is never the full set's, and the lap
card's bar skips it; rows from Dec 20 on), `bank_size` (the bank's recorded
size: tasks.json for tuned, the size `round.mjs report --log` read for a
held-out bank; with it, `slice` is always written, true or false, and
readers trust it instead of guessing; `tools/ux-eval/bank-size.mjs`), `panel` (riders per panel agent, when
panel rows are in the round) with `n_eff` (observations: a task's panel riders count once; `pass_ci95` is drawn on these,
`tools/ux-eval/method.mjs`), `agents` (agents that rode the bank, from `round.mjs report --log`), `independence`
(on the checked bank: `{round, matched, habit, agreement, gaps: {matched, mean: {success, ease: {n, sum, sq}}}, flags,
accepted?}`; gaps pool across rounds, ADR 0029), `by_persona` (`{persona: {n, pass}}`), `source`.
Bar before a real ride (docs/ux-eval.md): pass ≥ 0.9, SEQ ≥ 6, no severity
3-4 open.

## round-cost.jsonl
`{"at": ISO time, "round": rounds.jsonl key (plus "|experts" for an expert
pass), "part": "tuned" | "heldout" | "experts" | "other", "agents": agents
spawned, "agent_tokens": their total tokens, "tokens_per_agent", "slice":
true for a held-out slice (optional), "note"}`. One line per part of a
round, logged at the round's close with
`node tools/metrics/round-cost.mjs --round "<key>" --agents N --tokens T`;
`--show` totals per round. Each rider agent carries ~155k tokens of fixed
overhead, so `agents` is the lever (batches of 15, held-out slices). A row
with `"projected": true` (and `parts`) is a forecast to compare against,
never a measurement. Seeded with round 10 (Dec 19, 9641149): 21 agents,
3,536,383 tokens.

## agent-cost.jsonl
`{"at": ISO time the agent finished, or a date when the time is unknown, "kind": "builder" | "rider" | "judge" | "reviewer" | "expert", "agents": count in this row (default 1), "tokens": their total, "name": short label (optional), "sha": commit it shipped or judged (optional), "task": what it did (optional), "ms": wall time (optional)}`.
Log each spawned agent when it returns:
`node tools/metrics/agent-cost.mjs --kind builder --tokens N [--sha] [--task "..."] [--ms N]`
(`--show` totals per kind). It is the cost side of the North Star pair in
`tools/metrics/performance.mjs`: tokens per validated change (changes counted
from this ledger's first row) and iterations per active minute (from
`ci.jsonl`). An agent nobody logs makes tokens per change read low, so the
first reads (Dec 20, 14 rows) are a floor. Union-merged like the others;
`test/agent-cost.test.js` checks every row's schema.

## variants.jsonl
Write one line when you try a variant, and another when one ships:
`{"at": ISO time, "change": "short name", "variant": "a", "phase": "explore" | "exploit", "status": "tried" | "shipped" | "dropped", "sha": commit or null, "measure": "what you judged it by", "result": number or text, "by": "stream id"}`.
`explore` = trying ideas wide; `exploit` = tuning the one that won. The ratio
of tried to shipped, per phase, shows whether we explore enough.

## incidents.jsonl
One line per time main went red or the live site broke:
`{"at": ISO start, "until": ISO end, "kind": "red-main" | "live-broken", "minutes": number, "sha": commit, "cause": "short", "caught_by": "ci" | "smoke" | "drill" | "person", "guard": "what now stops it"}`.
Agents read it before planning; every incident needs a guard.

## findings.jsonl
`{"id": "F-n", "at": date, "task": task id or null, "where": "what the rider meets, generic words", "severity": 0-4 (Nielsen), "heuristic": "H1".., "stream": "W2", "source": "blind" | "heldout" | "heldout-evidence" | "expert" | "owner" | "ride" | "demo" | "audit" | "review" | "eval" | "process" (a rider-method flag, round.mjs Independence check; ADR 0029), "reviewer": "<lens id>" (source review; ADR 0017), "sha": commit seen at, "status": "candidate" | "open" | "fixed" | "verified" | "wontfix", "confirmed_by": "who confirmed a candidate" (optional), "retest": "what re-test showed it" (on verified or reopened rows), "note": "short"}`.
One id, one first row (ADR 0024, `tools/ci/ledgers.mjs`, checked on every
push): only the row that claims the id carries `where`; status changes leave
it out, and a text fix appends `{"id", "at", "correction": true, "where", "note"}`.
Status changes append a row with the same id (latest row wins; `fixed` adds
the sha, `verified` means blind riders passed it after the fix: append it with
`node tools/loop/research.mjs --verify F-n --by "<round: result>"`, or `--reopen`
when the fix didn't hold; `research.mjs` lists fixed findings awaiting a re-test).
Severity rule (`docs/loop.md`): a severity 3 one rider found starts as
`candidate`; a second rider or a reviewer confirms it by appending
`status: "open"` with `confirmed_by` (for example "second rider, round 9",
"sensei"). Only `open` counts as `sev34.open`; candidates count apart as
`sev34.candidates`. Held-out blind misses, two riders in one round and any
severity 4 start `open`. Rows before Dec 19 with no candidate step read as
confirmed. No numbers
from the owner's real account. `tools/loop/next.mjs` counts open severity
from here; an empty file reads as unknown, not zero.

Opportunities share the file: `{"id": "P-n", "kind": "opportunity", "at", "task", "where": "the opening, generic words", "source": "rider" | "expert" | "owner" | "bright-spot" | "data" | "research" | "ours", "stream", "moves": points of task success or ease it may add, "confidence": 0-1, "cost": "S" | "M" | "L", "status": "open" | "queued" | "taken" | "dropped" | "expired", "idea": "O-n" if shaped into one}`.
They never count as severity; `tools/loop/sparks.mjs` ranks the open ones
(value: `rank` if given, else moves x confidence / cost, S=1 M=3 L=8; x source
weight; x recency; near-duplicates folded) and only the top 10 reach the grow
lane. `sparks.mjs --expire` appends `{"id", "status": "expired", "expired_at",
"by", "note"}` for sparks 7+ days old that never reached the top 10 and were
never acted on; the spark's own `at` stays its logging date.

## reviews.jsonl
`{"at": ISO time, "sha": commit reviewed, "lens": "architect" | ... (ids in
.claude/skills/review/lenses.json), "verdict": "pass" | "changes", "raised":
["F-n", ...], "independent": true if a reviewer who didn't build it walked it}`.
One row per lens walked, clean passes included (they are the denominator).
`tools/loop/research.mjs` joins it with findings' `reviewer` field: per lens,
reviews, raised, real (later fixed, verified, or confirmed), noise (wontfix).

## evals.jsonl
`{"at": ISO time, "sha": commit (7), "id": "V-1", "area": "voice" | "readiness" | "difficulty" | "agents", "kind": "regression" | "capability", "n": samples, "pass": samples passing, "rate": 0-1, "ci95": [lo, hi]}`.
One row per case per recorded run. `tools/loop/loops.mjs` reads each case's
latest row: `evals.coach` and `evals.agents` are mean capability rates,
`evals.regression` the share of regression cases at 100% (docs/evals.md).

## efficiency.jsonl
`{"at": ISO time, "sha": HEAD (7), "since": window start, "last_round": the
round-cost key the round metrics read (null if none), "values": {metric:
number}, "passing": budgets met, "budgets": budgets with data, "breaches":
[metric], "worst": {"metric", "value", "budget", "over": share past it} or
null, "zero_catch": [layer: "lens:<id>" | "smoke" | "evals"], "filed": [P-n],
"ratcheted": [{"metric", "from", "to"}]}`. Values: `deploys`,
`push_to_live_median_s`, `push_to_live_p90_s`, `gate_median_s`,
`test_step_median_s`, `smoke_step_median_s`, `red_mains`, `red_minutes`,
`smoke_pass|fail|fail_drill|real_catches|false_alarms` (a real catch is an
incident caught_by smoke, kind live-broken, not a drill), `auto_reverts`
(+`_drill`), `reviews`, `review_raised`, `review_became_finding`,
`eval_runs|cases|catches|pending`, `sparks_logged|acted|expired`,
`sparks_acted_ratio` (the audit's own breach sparks excluded), `fixes`,
`fixes_reopened`, `reopen_rate`, `agents_per_round`, `tokens_per_round`,
`tokens_per_agent` (latest costed round). A run identical to the last row
on the same day adds no row. Breach sparks in findings.jsonl carry
`"breach": "efficiency:<metric or layer>"`. Budgets: `{"dir": "max" | "min",
"budget", "unit", "baseline" (the Dec 20 hand audit), "integer", "floor" |
"ceil"}`; `ratchet` `{runs, margin, step}`; `layers.<id>.corrected` (judge
afresh from then) or `.keep` (why a zero-catch layer stays); `ratchets` logs
each tightening.

## bench.jsonl
Checks off by default for lifting (ADR 0113), read with `node tools/loop/bench.mjs`. A check: `{"id", "state": "benched" | "back" | "retired", "at": date,
"name", "why", "run": how to run it, "sign": last sign of life}`; a later row with the same id moves it. A miss tried on them: `{"miss": generic words, "at",
"sha": the version with the fault, "caught": ids, "how": what was run and what it said}`; an id under `caught` is back in use from then on.
