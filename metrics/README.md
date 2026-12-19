# metrics/

Raw, append-only JSONL that agents read before planning. One JSON object per
line; never edit or delete a line, only append. Readers sort by time. CI
never writes here (it would collide with builders): agents run the pullers
and commit the new lines with their work. `pulse.html` charts these files.

| File | Written by | One line is |
|---|---|---|
| `ci.jsonl` | `node tools/metrics/pull.mjs` | one settled run of test-and-deploy on main |
| `rounds.jsonl` | `node tools/metrics/rounds.mjs` | one UX round from `docs/ux-scores.csv` |
| `variants.jsonl` | the agent that tried it, by hand | one variant of a change, tried or shipped |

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
`step_s` (seconds per step name).

A row lands only once settled: a cancelled push waits for the run that
shipped it, a red run for the run that turned main green.

## rounds.jsonl
`round` (`date|commit|method`), `date`, `commit`, `method` (`blind` ·
`screen`), `tasks`, `pass_rate` (0-1), `seq_mean` (Single Ease Question,
1-7, null if not asked), `by_persona` (`{persona: {n, pass}}`), `source`.
Bar before a real ride (docs/ux-eval.md): pass ≥ 0.9, SEQ ≥ 6, no severity
3-4 open.

## variants.jsonl
Write one line when you try a variant, and another when one ships:
`{"at": ISO time, "change": "short name", "variant": "a", "phase": "explore" | "exploit", "status": "tried" | "shipped" | "dropped", "sha": commit or null, "measure": "what you judged it by", "result": number or text, "by": "stream id"}`.
`explore` = trying ideas wide; `exploit` = tuning the one that won. The ratio
of tried to shipped, per phase, shows whether we explore enough.

## incidents.jsonl
One line per time main went red or the live site broke:
`{"at": ISO start, "until": ISO end, "kind": "red-main" | "live-broken", "minutes": number, "sha": commit, "cause": "short", "caught_by": "ci" | "smoke" | "drill" | "person", "guard": "what now stops it"}`.
Agents read it before planning; every incident needs a guard.
