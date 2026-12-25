# 0083 No lifting screen ships that no critic has looked at

- Status: accepted (the owner asked for hard gates on events, not something an agent has to remember)
- Date: 2026-12-24
- Structural: test method (a model reads before a push, plain code holds the door), workflow (the push tool)
- Extended by: 0094 (the ride page, three readers)
- Extends: 0069 (one plain question stays for the other pages), 0017 (review lenses)

## Context
The lifting page passed every check, and one real evening turned up 33 faults. Our critics found 6 of them, and nobody had to run them.
A better pair finds 18 to 21 (`docs/critics.md`), which is worth nothing if it isn't run.

## Decision
- **A receipt, checked by plain code.** `tools/critic/gate.mjs` hashes every file that can reach the page's screen or speaker. A push needs a row in
  `metrics/critic.jsonl` for that hash, and an answer to each point where a critic says a person would stop or the change made something worse. No model, no key and no money in CI.
- **It holds where something ships**: first thing in `tools/ci/push.mjs`, and in `npm test` when CI runs it, so a pull request goes red and a release
  stops. Not on save or in a local `npm test`: a reading costs about 260,000 tokens and half-done work isn't worth one.
- **Unchanged is free.** Every push that touches a shared file changes the hash; a scripted walk (20 s) then shows that no word and no drawing changed.
- **A new page or section fails** until `tools/critic/screens.json` says who looks at it.
- **Lazy readers are caught, liars aren't.** Each picture carries a code that is written down only as a hash, and one picture is spoilt on purpose. Somebody with the
  repo open can still write a false row; the row is in the diff.

## Options weighed
- A Claude Code hook (`.claude/settings.json`): blocks the moment an agent edits, but our cloud jobs start outside the repo and don't load its settings (ADR 0070). A gate that
  mostly doesn't fire is worse than none.
- A git pre-push hook: has to be installed in each clone, and the push tool already is that place.
- A model run in GitHub Actions: needs a key and money there.
- Hashing pictures: the same page came out a shade different on two of three runs. The walk hashes what is drawn instead.

## Consequences
- A lifting change that shows costs 150,000 to 260,000 tokens and about three minutes per push. If that is too much for a week of small changes, batch them; don't loosen the gate.
- Builders who merge main see their pull request go red until they judge the joined version. That is the version that would ship.
- Four of the lifts are walked. The other drawings are held by rules in code (ADR 0073), and their words by nobody.
- Look again on Jan 14: how many "stops" were fixed against answered, and what `critic.mjs score` says about his own finds.
