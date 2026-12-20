# Research stream: agent performance

Why: the owner made performance a North Star (Dec 20): raw speed,
throughput and scale, for the product and for how we build it. Faster
validation means more iterations per minute, and fewer tokens per validated
change stretch the weekly usage further. The two numbers we steer by come
from `tools/metrics/performance.mjs` (lap card, Performance section); each
optimization banks its measured delta in LESSONS `## Performance`.

Status: reading list only. Nothing fetched yet. Absorb one item at a time
(skill `absorb`: patterns, not copies), and turn each into a measured
change with a before and after number.

## Reading list, in the order to absorb

1. **Prompt caching.** How cache hits are priced and how long a cached
   prefix lives. Question: if every builder brief starts with the same
   CLAUDE.md, Rules index and builder.md bytes in the same order, how much
   of a spawn's ~250-330k tokens is a cacheable prefix, and does our brief
   order (task text early) break the cache?
2. **Batching evaluations.** Batch APIs and many cases per agent. Question:
   rider agents carry ~155k tokens of fixed overhead each; what batch size
   keeps answer quality (task success agrees with smaller batches within the
   95% interval) while cutting agents per round?
3. **Eval sampling.** Stratified samples, sequential testing, stopping
   early when the interval is already decisive. Question: how many tasks
   per round does the bar's decision actually need, and can a held-out
   slice replace the full bank between full rounds without drifting?
4. **Test impact analysis.** Running only the tests a diff can affect,
   with a full run on a schedule. Question: what share of the ~1,600 tests
   does a typical push touch, and what would the gate's seconds be if it ran
   only those plus a smoke set (with the floor check kept on the full run)?
5. **Incremental builds and caching in CI.** Content-addressed caches,
   skipping unchanged steps. Question: which ship steps (checkout, setup,
   gate, deploy) repeat identical work push to push, and what does the
   docs-only skip teach us to extend?
6. **Training science as a measurement model.** Power-duration curves,
   FTP tests, ATL/CTL/TSB (exponentially weighted load), aerobic decoupling.
   Question: our lap card uses simple 7- and 28-day means; would the
   exponential versions (7 and 42 days) read our usage pattern better, and
   what is the honest "test" for our FTP (a planned one-hour push block)?

## Questions that cut across

- Which agent kind dominates tokens per validated change once every agent
  is logged (`node tools/metrics/agent-cost.mjs --show`)?
- Does tokens per change fade over a long session (decoupling), and does a
  fresh session after a break recover it?
- What is our cadence ceiling: where do more parallel builders stop adding
  validated changes per hour (queueing at the deploy lock, rebase conflicts)?
