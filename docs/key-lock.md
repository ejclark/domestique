# Key lock: answer keys that still match their screens

`test/key-lock.test.js` runs `tools/key-lock/check.mjs` on every `npm test`.
It fails when a screen change makes a UX answer key (`test/ux/tasks.json`)
stale, so the builder finds it at push time, not a judge after blind riders
have answered. `test/ux/render.test.js` checks `evidence` is still on screen;
this checks that the `key` and `must` still agree with it.

## What it checks, per task (screen + voice lines + the question)
- **self**: the key, read as an answer, passes its own `must`/`mustNot`.
- **key-number**: every number in the key's prose is on screen. Unit-aware
  (188 W is not "heart rate 163 to 189"; 4 W is not the "1 2 3 4" zone scale);
  durations compare in seconds (0:30 = 30 s, 1:20 = 1 minute 20 seconds).
- **must-number**: every literal number a `must` alternative pins (`189`,
  `4 ?w`, `87 ?%`) is on screen. A pinned number that's gone either fails a
  right answer or passes a wrong one.
- **unanchored**: each `must` group has an alternative the screen says
  (matched at a word start, so `low` doesn't hit "follow"). A group nothing on
  screen says is an inference; it fails unless `known.json` names it with why
  a reader still gets there.

```sh
node tools/key-lock/check.mjs              # locked/STALE per task
node tools/key-lock/check.mjs --all        # also shows accepted findings
node tools/key-lock/check.mjs --bank <tasks.json> --render <render.mjs> --known none   # another commit
```

## When it fails
1. Read the finding: `live-06 key 4 W: key says "4 W", the screen doesn't`.
2. If the screen is right, update that task's `key` and `must` in
   `test/ux/tasks.json` to what a correct rider would say from it now.
3. Log the change with its reason in `docs/ux-keys-changelog.md` (old → new,
   and why), plus a right and a wrong sample in `test/ux/keys.test.js`.
4. Re-run `npm test`. If the screen is wrong, fix the screen instead.
5. Only a deliberate inference or an owned, dated fix goes in
   `tools/key-lock/known.json` (finding id → reason). An entry that no longer
   occurs fails the test: delete it when the key or screen moves.

## Proof (Dec 19)
- **Round-3 replay** (bank and screens at 474185b; same result at e385dec, the
  commit round 3 rode): flags **live-06** (key 186 W and 4 W more; `must[2]`
  pins `4 ?w`; screen 188 W, 2 W more), **live-12** (key 189 W and 85%;
  `must[1]` pins `189`, on screen only as a heart rate; screen 188 W, 87%),
  plus **live-07** (key 119 W, 9 W; screen 117 W, 7 W) and **live-10** (its key
  failed its own `must`). The judge later changed all four. 26/30 locked.
- **live-14 is not caught, honestly:** "Strong interval" was on screen at
  474185b and still is (added in eb1064e, never removed). The round-3 miss was
  a key too narrow for an answer given in the screen's numbers (244 W, 4 W
  over), not a stale one. No deterministic drift check finds missing synonyms;
  that stays the judge's job.
- At 1520288 (the near-miss verdict fix, before its key update) it flags
  live-12: the key still cited "the 3% grading margin" the screen dropped.
- **Current main:** 30/30 locked, `known.json` empty. One note for the bank
  owner: live-09's question quotes "creeping up 7%", which the screen no longer
  says (it shows "same power, +7% vs 1st half"); its `must[1]` is anchored only
  by the question's word.
- **Mutation:** adding 1 to the "W more" gap in `src/zone-bars.js` fails the
  test naming `live-05 key 46 W` and `live-06 key 2 W`. Renaming "Strong" in
  the plan note does not: live-14's key also accepts the screen's numbers.
- Runtime: the check itself ~10 ms; rendering the 30 screens ~1 s (shared
  with render.test.js, mostly live-12/13's simulated rides).
