# Pixel riders: blind riders answer from phone screenshots

Parked Dec 23: why, and what brings them back, is in the registry of skill `evals`.

The text render (`tools/ux-eval/render.mjs`) lets blind riders answer from a
description of each screen. It can't show what a glancing rider actually
uses: visual hierarchy, what each colour is doing, size, contrast, crowding.
Pixel riders get the same task, persona and question, with a real phone
screenshot of the app in that state instead of the text.

## Run it
```sh
node tools/pixel-eval/shoot.mjs                  # the starter five, day and night
node tools/pixel-eval/shoot.mjs --ids live-01,live-08 --themes night --out /tmp/px
node tools/pixel-eval/prompts.mjs --manifest /tmp/px/manifest.json --batch 5
```
- `shoot.mjs` serves this checkout, opens headless Chrome as the owner's
  Pixel 6, 412 × 915 CSS px at DPR 2.625 (`tools/e2e/devices.mjs`; Android Chrome user agent, touch, Central time, reduced motion) and
  writes `<task>-day.png`, `<task>-night.png` and `manifest.json` (default
  `tools/pixel-eval/out/`, don't commit it). Without Chrome it prints
  `pixel-eval skipped` and exits 0. About 1 to 2 s of real time per minute ridden.
- `prompts.mjs` writes `<task>-<theme>.md` (and `batch-<theme>-N.md`) that
  point at the PNGs by absolute path (`--images` if they'll be read from
  somewhere else). Same JSON reply as `.claude/agents/blind-rider.md`; no
  answer key, no screen text. The voice lines heard in the last 45 s come
  from the real app's speech during the shot.
- In Actions: `.github/workflows/pixel-eval.yml` (manual, or a push touching
  `tools/pixel-eval/**`) uploads everything as the artifact `pixel-eval`.

## How the real app reaches a task's state (no app hook)
`tools/pixel-eval/harness.mjs` is injected before any app code and changes
only the page's own globals:
1. **Storage seeds**: profile (FTP, max and threshold heart rate), coaching
   mode, bands, workout, theme (`ride-coach:theme`), view, and two
   remembered sensors.
2. **Web Bluetooth**: a strap and pedals the page already has permission
   for, so the app's reconnect-on-boot links them; readings go through
   `ble-parse.js`, the 3 s power average and crank cadence like real ones.
3. **Speech**: spoken lines are kept (and heard by the rider) instead of played.
4. **Virtual time**: Date, performance.now, timers and animation frames.
   The page boots in real time, then Start is pressed and the ride runs to
   the task's second in a few real seconds (a frame every 100 ms), then
   settles a few frames inside that same second.

The rider is the replay harness's persona and seed (`tools/replay/riders.mjs`)
aiming at the full plan's targets (`src/plan.js`), the same inputs the text
screens use, so the two renders can be compared task by task. Numbers can
differ by a beat or a watt: the app averages power over 3 s and ticks on its
own clock.

## Checking a shot is the right state
A screenshot of the wrong state is worse than none. Each manifest entry has
the ride clock, the voice lines, `checks` (the task's `evidence` regexes on
the page's visible text) and `inView` (the same on the first screen only, no
scrolling: an answer below the fold is one a glancing rider doesn't see).
Both are for the builder, never in a prompt. The run log prints one JSON
line per shot (clock, voice lines, first-screen text), so a run can be
checked without its artifact. Look at a few PNGs yourself too.

## Coverage
Live-ride tasks only (`screen: "live"`). Not built yet, listed in the
manifest's `skipped`: summary, history, start and settings screens; live
states with `drop` (a sensor going silent) or `partner` (group ride). The
harness imports from the local server, so it can't shoot the live site.

## Blind-rider note
`blind-rider.md` says to read one prompt file and nothing else. Image
prompts open with a line saying that reading the images they name is part
of the prompt; whoever spawns riders should pass the prompt path as usual.

## First pixel round (Dec 19, 2026)

Shots from run 50515562014 (main 79c9d2f), 3 fresh blind riders per theme,
5 live tasks each, graded with the bank's keys:

| Theme | Task success | Mean ease | Lowest |
|---|---|---|---|
| Day | 15/15 | 6.07 | live-10 (5, 5, 5) |
| Night | 15/15 | 5.80 | live-10 (5, 4, 5) |

Same pass rate as the text render on these tasks (round 4: 30/30, ease 6.1),
so for these five the text render is a fair proxy. What only pixels showed:
night reads a little harder, and live-10's two "Z5" labels (power and heart
rate side by side) still cost a second look. The builder also saw the heart
rate target box straddle Z4/Z5 (live-08) and the power target box span Z2/Z3
(live-11).
