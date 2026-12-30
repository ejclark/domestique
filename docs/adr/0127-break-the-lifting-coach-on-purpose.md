# 0127 Break the lifting coach on purpose: rules that always hold, believable faults, no AI

- Status: proposed (a draft pull request; the owner's idea, Dec 24, 2026)
- Date: 2026-12-30 (drafted Dec 24 as 0088)
- Structural: test method (`tools/chaos/`, a slice of it in `npm test`)
- Extends: 0038 (the gym buddy), 0049 (what blocks a release), 0069 (scripts first, one plain question after)

## Context
On the first evening with the coach the owner was the one who found what was wrong with it. One made-up lifter who did things
wrong on purpose, walked by hand, then turned up 21 problems in one workout. He asked for that as chaos engineering: plant
chaos, let the unpredictable feed the fixes. Pure chance is mostly noise; the method of the field is to say first what must
stay true, then break things, and look only where it stopped being true.

## Decision
- **Twelve rules first** (`rules.mjs`), about what a lifter would lose: sets, truth, safety, time, a way out. Checked from outside, against
  what the made-up lifter really did, never by asking the app whether it did well.
- **The real page, whole**, run by Node in a sealed room with a made-up browser round it. Not the coach's class alone: half of
  what went wrong on that evening sat between the parts (page, clock, voice, storage, reload).
- **Faults that happen to people**, each a line of data. A seed and a list play again exactly, so a failure can be cut down.
- **No AI in it.** What is only strange, and breaks no rule, goes to a critic with its picture (`judge.mjs`).
- **Its workouts break nothing today, so any broken rule is red.** Breaks we know and haven't fixed are in `known.json`, for the
  random runs by hand; the fixed set leaves them out, so that nothing there is excused.
- **It proves itself on every run.** Four bugs we once had are put back as the page is read; unseen, or no longer possible to put back, the test is red.

- **It blocks, and nobody keeps it alive** (ADR 0117): the fixed set runs with every change. There is no nightly job, no list of finds to feed.

## Options weighed
- Headless Chrome with `tools/rehearse/world.js`: truer, but a workout takes tens of seconds, so hundreds and not thousands. It stays for the release's own walk.
- The coach's class with `test/strength/buddy-gym.js`: faster still, and blind to screens, storage, reloads and two tabs.
- Random taps and words with no model of a lifter: finds crashes, and no lies.

## Consequences
- It reads the page by its words: a reworded title or button can turn it red though nothing broke. The message says so and names the file.
- The made-up lifter and browser are ours, so each find is played and read before it is called real.
- A new promise on the lifting page comes with a rule, a real mishap with a fault.
- The ride has its own already (`tools/chaos/ride/`, ADR 0098); they share the idea and not the code yet.
