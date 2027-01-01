# 0154 Coach reviews how the code is built, as a one-way ratchet

- Status: accepted (the owner: "I trust the ratchet", "pull more responsibilities into that space", Dec 31; moved ahead of the waiting drafts on Jan 1)
- Date: 2027-01-01
- Structural: a development dependency in `package.json`; a new folder `tools/coach/`; a step in the release check; a hook in the plugin (ADR 0070)

## Context
Nothing of ours said that a folder reached where it shouldn't, or that a function had become hard to follow: lifting's `draw()` went from 17 to 465 in two weeks.
Coach (`@lousy-agents/coach`, by the owner's mentor) reads both, by rule, with no model and no network. It reads only TypeScript, so it waited for ADR 0153.
On a copy it stopped three planted mistakes our 4,918 tests let through: two forbidden imports and a tangled function.

## Decision
- One script, `tools/coach/ratchet.mts`, asked at three moments: the end of a turn (the plugin's hook), before a push, and at a release. The hook holds no rule of its own.
- **Stops:** an import `layers.json` forbids; more code above 30, Coach's own line for "high", than the change started from. Nobody keeps a list: both versions are read whole. Coach's own compare can't tell for a file that was renamed or copied, and a knot of 465 got through that way.
- **Shown:** everything else a change brings. No rule is switched off. One finding can be marked fine, with its reason, in `tools/coach/fine.json`; the mark holds only while those lines read as they did.
- Types stay with `tools/types/check.mts` (ADR 0153). `npm run review` asks both.
- Exact version, no install scripts. `tools/coach/health.mts` works out a row of numbers a release, by kind and never one score, from git, so nobody feeds it.

## Options weighed
- Coach's own hook as it comes: it compares with the last commit, so a mistake that was committed slips by, and it looks for the repo where a cloud job doesn't start.
- Stop at every finding: 24 of 36 "writes into what it was handed" were a canvas or a button, which is that function's job. They are shown.
- Let it replace our scanners for handmade buttons, holds and pop-ups: it found none of 14 old mistakes of those kinds. They stay until something else catches their planted cases.

## Consequences
- An old function that grows stops a release until as much is taken out, there or elsewhere. 29 of the 43 app releases of Dec 30 and 31 would have been asked to.
- The full run needs Node 24 or 26 (GitHub has it). On 22 use `--no-layers`, as the push and the hook do.
- It sees in a constructor only `this.x = new Y()`: a class that takes the clock or storage by itself goes unseen.
- The hook runs the review of whatever branch is checked out, as `npm test` would: look at a stranger's pull request on GitHub, not in a checkout.
- A function can get under 30 by being cut in two for no reason. Only a reader sees that.
- **To take it back:** remove the step in `deploy.yml`, the line in `push.mts` and the plugin's `hooks/`. Nothing else leans on it.
