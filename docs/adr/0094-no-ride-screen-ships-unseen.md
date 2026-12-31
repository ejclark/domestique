# 0094 No ride screen or spoken line ships that no critic has looked at

- Status: accepted (the owner asked for critics on the ride like those on the lifting page, running by themselves)
- Date: 2026-12-25
- Structural: test method (three readers on the ride page before a push), workflow (the gate of 0083 now holds `ride.html` too)
- Extends: 0083 (receipt, plain-code gate), 0058 (each ride feature brings its own check)

## Context
The ride page passed every check, and two real rides turned up 34 things. Our readers, as they were, found 7 to 9 of them. The rider meets states that no
single picture shows: a sensor that drops out, a pause, a line said at the wrong second. Structure came out as small remarks beside six other questions.

## Decision
- **`ride.html` is judged at every push**, by the same gate and the same ledger. The walk rides through every state a real ride passes (`tools/critic/ride-walk.mjs`).
- **Three readers**: the ride lived through (looks), what stands where and for how long (bones), and the coach's words alone over five rides (talk).
- **Only the reader whose material changed reads again.** Words alone: one, about 100,000 tokens. A screen: one, about 190,000. When a fifth of the page differs from every whole
  reading so far, or `--full`: all three, about 430,000 (608,000 on Dec 29). Until Dec 29 that was every fourth change.
- **A reader settles only what it can see.** A point about the talk goes back to the talk reader, or stands. A reader of pictures had called one gone because it
  stood in a ride it never read.
- **Two walks are the same when their phrases are**, live numbers left out (`alike`), because the ride's clock never falls twice on the same half second.
- **What the critics changed for good**: the coach says one thing at a time and nothing while all is well; a pause, a lost sensor and a target look the same on every view.
  When the coached sensor is lost, what to ride by stands where the target stood.

- **Size, not a count, calls for a whole reading** (Dec 29). Counted by phrases on the screen, since two walks of
  one version differ in 15% of their lines. By this rule two of the six whole readings so far would have run. Of 24 paid readings none found a change that made the page worse, and the six whole ones kept naming
  the same open points: heart rate near its limit, a ride without sensors, Discard beside Resume. The lifting page keeps its count: there the whole readings did
  find about a dozen new points, on getting off a heavy bench press.
- **A reader of a change opens what changed**: nine releases in a row changed none or one of the lifting page's 37 pictures. Two planted faults, read this way by
  one fresh reader each, were both caught, for 203,000 and 218,000 tokens against 254,000. On the ride page four faults in one copy (`plants.mjs --ride`), two of
  them in no word: a first reader named all four, and called the Dial's number gone pale only slow, which holds nothing back. Told which pictures the change drew
  differently, a second fresh reader called all four worse, for 209,000 against 608,000 by three readers. Most of what is left is a helper's opening (ADR 0070), not reading.
- **One reader only when it can be told** (Dec 31): the pictures a change drew differently are known from the hashes kept with the reading it is held against (`shots`).
  Where that reading kept none, all three read, and theirs keeps them (`heldTo`). K-190, which today's ride page stands on, had none and got them from a new walk: same pictures,
  same talk. Tried with the four planted faults and no new reader: with them one reader, its prompt naming the same four pictures as the one that caught all four; without them three.
- **The words are noted when a picture is taken**: a view fades in on real time, so the same page's walk now and then lacked one, and paid.

## Options weighed
- By hand, as before: nobody ran it.
- One reader with ten questions: cheaper, and structure drowned in it. Kept apart, it found as many of the exam's finds as the reader of the ride did.
- A walk per view, by heart rate, at night: more pictures for the same reader, who then looks at each for less long. The layout test and the page audit hold those.
- Judging only files a rider sees: the gate can't tell which file that is; the walk can.

## Consequences
- A ride change that shows costs 100,000 to 430,000 tokens and about three minutes. Batch small ones; don't loosen the gate.
- Most of the gain is on finds the tuner had read; on the hidden ones it is small (3 and 2 of 11 before, 4 and 4 after). Half of what the owner found, neither run did.
- Not walked: coached by heart rate, night colours, the Lab, a laptop. Their words are read by the talk reader (one ride by heart rate), their looks by plain code only.
- Points the critics raise that belong to somebody else's files get an answer that says so; they come back in the next whole reading.
- Look again on Jan 14, with 0083: the next real rides' finds go in with `critic.mjs missed ... --page ride.html`.
