# metrics/

Since Dec 29 nothing here has to be fed by hand (ADR 0117). A check that matters sits in the release check, where it blocks; what is
real and left over is a draft or a GitHub issue.

## Still written, each by the tool that uses it
| File | Written by |
|---|---|
| `critic/` (`rows/`: a file for each reading and answer; older ones in `critic.jsonl`) | `tools/critic/critic.mjs record`; a page that looks or sounds different can't merge without its reading (`docs/critics.md`) |
| `bench.jsonl` | `tools/loop/bench.mjs`: checks that sit out on lifting changes (ADR 0113). A check: `{"id", "state": "benched" \| "back" \| "retired", "at", "name", "why", "run", "sign"}`; a later row with the same id moves it. A miss tried on them: `{"miss", "at", "sha", "caught": ids, "how"}` |
| `repeats.json` | by hand, with the fix it records: the kinds of miss the owner had to point out, the one question each puts in the next briefs, and its fix. The catches themselves are private: `judge-his-eye/calls.py` |
| `bar.json` | the targets (`CLAUDE.md`, "The bar") |
| `rounds.jsonl`, `round-cost.jsonl` | `tools/ux-eval/round.mjs report --log`, only when somebody runs a blind round (`docs/ux-eval.md`) |

## History, nothing new goes in
`findings.jsonl` (to Dec 29; `test/evals.test.js` still holds every fix in it to a test that names it), `reviews.jsonl` (to Dec 28),
`agent-cost.jsonl` (to Dec 27), `evals.jsonl` (to Dec 23), `ci.jsonl` (to Dec 20; `pulse.html` draws it), `incidents.jsonl`,
`efficiency.jsonl`, `loops.jsonl` (to Dec 20), `variants.jsonl` (to Dec 19). Their fields: this file as it stood before ADR 0117.

A union merge keeps both sides' rows; `tools/ci/ledgers.mjs` checks on every push that each still parses.
