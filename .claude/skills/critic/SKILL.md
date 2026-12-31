---
name: critic
description: Run the critics on a judged page before it ships (the lifting page and the ride page) and turn what they say into fixes. Also judges a clip, a picture or a map before it goes on the owner's TV. Use when the push tool or a pull request's check says "no critic has looked at this version", when a lifting or ride screen, spoken line or drawing changed and is about to ship, when the owner finds something on a judged page that the critics should have caught, when a clip or picture is about to be shown to him, and before changing what the critics are asked.
---

# Critic

Outcome: no lifting or ride screen, spoken line or drawing ships that nobody lived through, and each thing the
owner still finds himself makes the critics better.

## Before a push (not on every save)
1. `node tools/critic/critic.mjs` for the lifting page, with `--page ride.html` (on every command) for the ride. It walks by itself (20 to 40 s, no tokens). Same words and drawings as a version that was read:
   nothing to do, push. GitHub's check walks it too and clears it (ADR 0129).
2. It names one to three prompt files. Give each to a fresh helper with only the line it prints: no brief, no opinion, not
   what you changed. Then `node tools/critic/critic.mjs record`. It refuses a reader who skipped a picture.
3. It lists what would stop a person, and what your change made worse. Fix each and go to 1 (one helper rechecks), or
   `critic.mjs answer K-3 2 "<why it may ship>"`: a reason somebody can disagree with. "Known" is no reason.
   The rest is in `metrics/critic/K-3.json`: take the "slows" two readers share, leave the taste.
4. Commit `metrics/critic/` with the change. Clash in `metrics/critic/newest/`? Main has another change you can see: join it, then go to 1.

Cost, lifting: whole reading about 260k tokens, recheck about 150k. Ride: whole about 430k, a changed screen about 190k, changed words about 100k. A recheck
opens only the pictures that changed and their neighbours. The lifting page is read whole at every fourth change, the ride page when a fifth of it
differs from every whole reading so far, or when the reading it is held against kept no picture hashes (`shots`). So finish a batch of small changes first and judge it once.

A point on the lifting page that comes back after a release can't be answered in words again (ADR 0113): fix it, or `critic.mjs answer <id> <n> --ask
"<one question for the owner>"` and put that question in your hand-back. His decision, in generic words: `--his "<it>"`.

A false alarm is mostly our own rig (what the walk picks, taps or how its made-up rider starts): look at the picture and the code before you act.

## Before a clip, picture or page goes on his TV (ADR 0090)
1. `node tools/critic/clip.mjs rules <file> --role set|lesson|rest|start|page|plan`: free. Fix those first.
2. `node tools/critic/clip.mjs <file> [<second file>] --role … --ask "<what he must be able to do with it>" --topic <lift> --lift <id>`, one fresh helper with the line
   it prints, then `clip.mjs record`. Two files a helper costs a third less. Tell the helper nothing.
3. Fix the first layer that has faults (meaning, movement, body, finish) in one go, judge again, stop after two rounds that find nothing real.
4. Setup words, a bench angle or the gear changed? `node tools/critic/setup.mjs`: all lifts against the maker's own words, one helper, text only.
5. A lift moves wrong or like a puppet? `node tools/critic/effort.mjs old.mp4 new.mp4 --lift <id> --rep <seconds>`, blind.
6. A 3D lift's body or pose changed? `node tools/critic/joints.mjs <lift> --root <checkout>`: free, joints and back against measured people; `--look` adds one helper.
   Its muscles' chart or the skin's shader changed? `node tools/critic/muscles.mjs [--root <checkout>]`: free, is the color of biceps, triceps, front and back of the thigh on its own side of the bone (no other muscle). For a new look of the body give the second
   helper line that `clip.mjs --lift` prints, too (about 90k): place, outline, fibers. On trial: look at the picture before you act on it.
7. Somebody waits for a draft? `node tools/critic/quick.mjs draft.html --role start|rest|end|set --needs <requirements>`: under a minute, worst three, no receipt.
8. The TV tools ask `clip.mjs show`: it refuses what has no receipt. Changed the questions? Raise `VERSION` in `clips.mjs`, run `clip.mjs again`, count what now fails.

## A new or changed screen
Before you draw it: `docs/best-apps.md`, how the best apps handle that moment, with one question a gap for a cold reader.
It stands beside the looks, not in them: a look changes only after it is scored.

## When the owner finds something
`critic.mjs missed "<his find, reworded: this repo is public>" --kind words`, with `--caught` when the last receipt's
findings already had it. `critic.mjs score` gives it by kind. Three missed of one kind: change ONE look in
`looks.mjs`, score old and new side by side, keep it only if it beats the spread between two runs of the same prompt.

## What they can't do
They miss sound in the room, which screen or speaker is really on, how long is too long for him, and his taste.
A receipt says somebody looked, not that it is good. Scores and method: `docs/critics.md`. Why a gate: ADR 0083.
