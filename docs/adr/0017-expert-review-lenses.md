# 0017 Expert reviewers as lenses: a file router, one skill, checklists on demand

- Status: accepted; who reviews changed Dec 25, see the last section
- Date: 2026-12-19

## Context
The owner wants UX research, a principal architect, systems engineering, data
structures and product management (plus whatever else is missing) ingrained in
how we work, in the lightest form that changes decisions, with proof that
reviewers catch real problems. Until now the only experts were blind riders,
the judge and the sensei, all about the rider's screen; nothing looked at
ADR quality, CI and data flow, schemas, scope, leaks into the public repo or
page weight before a push. CLAUDE.md is at its 120-line cap, and every skill's
description is loaded into every session.

## Decision
- Nine lenses: ux-research, architect, systems, data, product, accessibility,
  security-privacy, performance, dual-audience (ADR 0018). Registry with
  triggers in `.claude/skills/review/lenses.json` (path regexes, added-line
  regexes, areas spanned, and which paths need an independent reviewer);
  checklists in `lenses.md`, one section each.
- `node tools/loop/reviewers.mjs` routes a diff to lenses deterministically
  (zero tokens); `--show` prints only the needed sections. One skill, `review`,
  says how; one agent, `reviewer`, takes a lens id when independence is
  required (ADR changes, task bank and scoring changes, fixtures, workflows,
  keys). Elsewhere the pusher walks the checklist itself.
- Findings use the rider ledger and scale (`metrics/findings.jsonl`,
  `source: review`, `reviewer: <lens>`, ADR 0015 candidates). Every walked lens
  logs a row in `metrics/reviews.jsonl`, passes included.
- CLAUDE.md carries two lines (push rule) and two skill rows; nothing else.

## Options weighed
- One skill per expert: 9 descriptions always loaded (~900 words in every
  session) and the model guesses which apply; no measurement.
- One agent per expert, always spawned: independent but ~5-10k tokens and a
  minute per lens per push; most pushes need 2-4 lenses, most of them routine.
- Checklists inside the loop skill: cheapest, but the loop skill grows past
  budget and the review never runs outside a lap.
- Prose in CLAUDE.md: over the cap; can't route or measure.

## Cost
Routing: one git diff, under a second, no tokens. A self-walked lens: its
section (100-200 words) plus a pass over the diff, roughly 1-3k tokens. An
independent lens: one subagent, roughly 5-10k tokens and a minute, only where
the registry says. (A guess, and wrong: about 200k, see the last section.)

## Consequences
Measured by `tools/loop/research.mjs` (lap card "Reviewers" line): per lens,
reviews, raised, real (later fixed, verified or confirmed by another source),
noise (wontfix), precision and yield. The retro cuts or sharpens a lens with
low precision or no catches in 20 reviews, and adds one where escapes (owner,
ride, held-out findings) cluster in an area no lens covered. Harder: one more
step before push, and the registry's regexes need upkeep (tests compile them).

## Independent review (Dec 19, after the first set)
Replayed over the last 200 commits, the first router asked for 2.5 lenses
and an independent reviewer on 31% of commits, against the "most pushes are
routine" assumption above. Causes fixed: every root page edit needed an
independent architect and a product walk (now only a new page does,
`pathsAdded` / `independentAdded`); tests, docs and ledgers counted toward
"spans 3 areas" (`areaIgnore`); every spark routed to ux-research; answer
keys in `test/acceptance/` routed nowhere. After: 2.1 lenses and 26% of
commits needing an independent reviewer, all on ADRs, the task bank and
scoring, key-handling code and workflows, on a measurement-heavy day. Watch
that share in `metrics/reviews.jsonl`; if it stays above a quarter on
ordinary days, narrow `independent` further (until Dec 25: the yield below decides now, not the share).

## Narrow triggers for four quiet lenses (Dec 20)
A same-day process audit of 57 logged reviews found dual-audience (9),
performance (5), systems (3) and product (3) raised nothing: their broad
triggers (every doc, every tool, any `setInterval` line, every ideas edit)
pulled them into routine diffs. Those four now fire only on their own files
(each section's "Fires on" line in `lenses.md`): dual-audience on ADRs,
`metrics/README.md` and the CLI cards agents read first; performance on
`sw.js`, the build step, ride hot paths and images, with no added-line
triggers; systems on workflows, `tools/ci|smoke|rollback` and `sw.js`;
product on vision, roadmap, the bar's targets and a new page. The other five
keep their nets. Replayed over the last 200 commits: 1.54 lenses a commit
before, 1.18 after; the four fired 112 times before, 38 after. Harder: a
change that concerns a quiet lens outside its files needs the pusher to walk
it by hand (`--show`). Watch escapes in those areas; widen a trigger only
with a finding that it would have caught.

## One fresh reader, no self-walks (Dec 25)
A fresh reader sent back 19 of the 23 changes they read. Builders reading their own asked for changes in 6 of 199 lens
reviews (3%; fresh readers 29 of 38). Not a fair race, since fresh readers got the riskier files, but the gap is wide. Whether
the checklists themselves help is not known: two changes with 24 planted faults, read once each way by helpers who built neither, came
back 24 of 24 with and without the skill (every fault was found, so the test can't rank them; with it, one more real one).

- **Nobody reviews their own change.** The router says "one fresh reader needed" or "no reader needed"; a change without a
  reader leans on the tests and leaves no review row.
- **One reader for the whole push**, with every lens that fired, instead of a helper per lens. A new page still gets the plain
  question from a reader of its own (ADR 0069).
- **Called for where a fault costs most.** Added: what is saved and synced, for rides and lifts; what leaves the phone; and
  workflows, `tools/ci|smoke|rollback` and `sw.js`. Also the review rules themselves. Dropped: a new or edited ADR by itself. The files
  it decides about do the calling, and a decision reversed or changed in place says so in its Status line, which does call.
- All ten lenses stay. Product and systems never asked for a change, but systems was only ever self-walked and product
  read by someone else once.
- **The log tells the truth**: `close.mjs --read` wants each lens's verdict, never a pass by default; `--walked` still works
  for older briefs, logged as a self-walk; `skills=` is `none` unless a skill was opened (it said `review` every time).

**Cost.** Replayed over the 68 pushes since Dec 22: the old rule asked for 95 helpers on 54 of them, and 12 changes were read;
this asks for 47 readers, one each. Followed to the letter it is less than the old rule and more than what we did. What one costs, one try
each on two past changes with 16 known faults, the diff, checklists and callers handed over in one file:

| Reader | Tokens | Known faults found |
|---|---|---|
| General helper (138k is start-up) | about 200k | the first change's 12 are its own finds |
| Two-tool helper (73k is start-up), reads what it likes | 308k, 232k | about 9 of 12, 2 of 4 |
| The same, at most six looks past the hand-over | 149k, 150k | about 7 of 12, 1 of 4 |

So the start-up is not the whole price: a reader that can't search opens whole files, and a small one left free costs more than a general one.
Capped, it costs a quarter less than a general one and misses more, so it isn't the default. Agent `reviewer` (four tools, can search) should start
low and read little, but our cloud jobs can't start it yet (ADR 0070), so its price is untried. Every one of them also found real faults nobody had listed (three in the live app), so one read never proves a change clean.

Harder: a fault in a file that calls nobody has only the tests in its way, and the push tool prints the router's answer without checking it was
followed (P-459). Watch the share of changes sent back over the last 20 read (`research.mjs`, lap card): under about a third, narrow
`independent`; a fault that got past, widen it.
