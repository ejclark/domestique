# Breaking the lifting coach on purpose

Eric's idea (Dec 24, 2026): plant chaos, and let what falls out feed the fixes and the judges. A made-up lifter walks
through whole workouts on the real lifting page while believable things go wrong. Twelve rules say what must hold anyway.
Plain scripts: no AI, no browser, no network, nobody's real lifts. About one workout a second on four cores.

```sh
node tools/chaos/run.mjs                        # 200 workouts; what broke, worst first, each cut to its shortest
node tools/chaos/run.mjs --minutes 20 --gate    # many more; red on a cause that is not on file
node tools/chaos/run.mjs --seed 17 --show       # one workout, line by line; --case '<json>' for a cut-down one
node tools/chaos/run.mjs --only away,sleeps     # these faults only; --clean: none
node tools/chaos/run.mjs --app ../other-checkout   # the same against another copy of the app, before it is merged
node tools/chaos/run.mjs --known                # which breaks on file still break, which are fixed
node tools/chaos/judge.mjs <run.json> <folder>  # the strangest that broke no rule: picture and spoken lines, for a critic
```

## How it fits together
| File | What it is |
|---|---|
| `rules.mjs` | What must always hold (the steady state), checked from outside: what he really did, against the screen, the voice and what was written down |
| `faults.mjs` | What goes wrong, 50 kinds: he walks off, says done early or twice, is misheard, forgets "coach", lifts another weight; the mic, the network, the coach or the laptop goes; the page loads again; a second tab |
| `lifter.mjs` | The made-up lifter: reads the screen, lifts, speaks, and walks over to press a button when speaking didn't work |
| `world.mjs`, `dom.mjs`, `page.mjs` | The browser round the page: clock, voice, microphone, storage, sleep. The page itself is `src/strength/main.js`, unchanged, with three slow sums remembered (`HASTE`) |
| `sim.mjs`, `dice.mjs`, `shrink.mjs` | One workout from a seed; the same seed plays the same; a failure is cut down to the fewest faults on the plainest day |
| `plants.mjs` | Bugs we once had, put back as the page is read, to prove that the rules see them |
| `known.json` | Breaks on file and not fixed yet. By hand, `--gate` is red only for a new one; `npm test` is red for any, as its workouts break none. `*:two-tabs` stands for whatever rule that cause breaks |
| `fixed.json` | The workouts that `npm test` plays (`test/chaos/`) |

## When it runs
- **Every change:** `test/chaos/` in `npm test`: four old bugs put back and caught, two clean workouts, the fixed set. 20 s here, up to 80 s on one of GitHub's three test machines, and it blocks.
  Red in every workout at once: a line on the page was reworded, and `screen.mjs` reads it by its words. An old bug that can't be put back: its piece of code was reworded, see `plants.mjs`.
- **By hand, before a change to the lifting page goes out or before a real workout:** 200 random ones, about four minutes. No job runs it by itself
  (ADR 0117): what a random run finds becomes a fixed case in the check, or an issue, the same day.

## When it finds something
1. Play it: the report prints the seed and the cut-down case. Is it the app, or the made-up world? A world that is wrong gets fixed here first.
2. A real one: fix it, or a line in `known.json` with its shortest case.
3. Fixed: `--known` says so. Take the line out and put the case in `fixed.json`, so it can't come back.

A new lifting feature that has a promise ("it never logs a rep by itself") gets a rule. A thing that went wrong in a real
workout gets a fault.

## What it can't see
A second cause that breaks the same rule the same way as one on file: it shows only once the first is fixed, so fix the short list soon.
What it looks like (that is `judge.mjs` and a reader), whether a line is kind or clear, and how a real microphone, Chrome
and Claude behave: how often a fault strikes here is our guess. `likely` only puts the finds in order; it is not a rate.
Rows in the browser's database (`records('lift')`) are not made up here, so only the page's own saved value is checked.

## What the first night gave (Dec 24, 2026)
3,839 workouts and about 58,900 sets, on five versions of the coach as it was being changed. The first 1,600 broke 37 ways: about 15 were real, the rest
were the same cause under two names or a mistake in the made-up world. That is the main cost of this method: play and read each new find before passing it on.
On the version that joins the evening's work 67 of 452 workouts broke a rule, for the 15 causes on file, one of them new.
The last 398 brought one small new cause, so for these faults it is nearly dry. Replaying the cases on file against a branch that says it fixed
them (`--known --app <copy>`) found 8 of 18 gone, and 50 fresh workouts aimed at the same faults still saved a wrong set in 5.

## What Dec 30 gave, before a workout by voice
About 730 workouts on that day's page. 10 of the 16 breaks on file no longer happen. Three were new: a command said two or three seconds after
another answer was lost as Claude's reply came in, "pause" too; the question about a sore part didn't take its own button's words without "coach";
"add a rep" in the last second of a rest is dropped. All three were fixed and live the same night, and are in the check. Most first finds were again the made-up world's:
it lifted one side of a two-sided set, and took the screen's short names for other lifts.

Another 150 on the version with those fixes in it (2,225 sets): 14 broke a rule, 7 ways, 5 of them on file. The two new ones were the made-up
world's: the lifter never answered "How many in all?", and a "pause" said to a microphone that was off counted as heard. Both mended here.
