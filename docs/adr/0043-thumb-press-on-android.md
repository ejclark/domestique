# 0043 Press the ride buttons through a real Android, on an emulator in CI

- Status: accepted
- Date: 2026-12-22
- Structural: a new test method and a new workflow (`thumb-press.yml`)

## Context
Holding Stop on the owner's Pixel 6 selected the button's words, Android cancelled the press and the ride went on (fixed in
3317d48). Every check passed before and after. DevTools touch events go straight to the page, so headless Chrome never runs
Android's own long-press handling, and the unit test for the fix reads the CSS instead of pressing anything.

## Decision
- `tools/touch/run.mjs` drives Chrome on an Android 16 emulator and presses with `adb shell input`, which goes through Android
  like a finger does. It holds Stop still and with a small roll, brushes it, slides off it onto Pause, holds and taps
  Pause, and holds the coach's strip; it fails when any words
  get selected or the button doesn't do its job.
- **Every run first presses the build with the bug (8556ccf), which must fail.** If an Android or Chrome update stops showing
  the bug, the run goes red instead of quietly proving nothing.
- It runs apart from the deploy, so it never slows one: on a push to main that touches the buttons (`index.html`,
  `polish.css`, `ride-bar.css`, `talk.css`, `styles.css`, `src/start-stop.js`, the check itself), on pull requests to the same files, and nightly for
  everything else. It takes about 4 minutes.
- No packages and no third-party action: the runner's own Android SDK. New SDK licences stop the job; they are never accepted
  by script.

## Options weighed
- Headless Chrome with `Input.dispatchTouchEvent`: tried for 3317d48; it doesn't start Android's selection.
- A device farm: real Pixels, but an account and a bill. Worth it only for a bug the emulator can't show.
- In the deploy gate: 4 more minutes on every push for a file set that changes in a few of them.

## Consequences
- A touch bug on these buttons is caught without the owner, but up to 4 minutes after it is live, not before.
- The emulator's Chrome is the one in its system image (133), older than the owner's.
- It covers one thumb on one button at a time: not sweat, gloves, two fingers or a phone on a shaking bar.
- Its first runs also found the coach strip's button (`#talk-go`) selecting its words when held; fixed and in the check with
  the joined ride bar.
- A new ride button needs a line in `tools/touch/press.mjs`.
