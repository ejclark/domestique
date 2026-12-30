# 0125 His numbers and lifting setup are kept online too, and nothing there is written over unseen

- Status: accepted (the owner, Dec 26 and 29, 2026: numbers kept only in a browser are not good enough; one address with two workouts "makes just zero sense")
- Date: 2026-12-26
- Structural: a new kind of row on the server, and what the copying may take down and send up
- Extends: ADR 0065 (what may go online), 0067 (a home online), 0085 (copied means seen there), 0104 (the laptop)

## Context
Rides and lifts came back after a cleared browser; FTP, heart rate limits, weight, equipment, working weights and the lifting plan did not. A ride is written once,
so "the newer wins" is enough. A number changes, and every page of an empty browser writes the app's own guesses down as it opens: copied the same way, a new phone would wipe him.

## Decision
- **Six small rows a person**, kind `set`: `numbers` (FTP, max and threshold heart rate, their dates, the "eased after a break" note), `weight`, `kit`, `weights` (next weight and reps by
  exercise, what he says he usually lifts), `program`. Each is a yes-list of fields (`src/home/sets-fit.js`) and moves whole.
- **What comes down is checked against the same list**: a row with anything else in it is never put in place, since pages draw these values as they are. A row carries `form`; a page that finds a form it
  doesn't know leaves the row alone, here and there. Whoever changes what a field means raises it.
- **Taken first, sent last** (`oneRound` in `src/home/follow.js`): take the numbers, then the rides and lifts have their round, then send. A device that never had a number set, or lost them, only takes.
  What is taken is told at once: a workout may start while the rest still comes.
- **The server refuses a blind write.** A send names the version it replaces (`?was=`); if another is there by then, nothing is kept and the device looks again.
- **Two devices that both changed one: he is asked**, once, on the page You, with both values side by side. Nothing moves on either side until he picks, and for a week he can take the other after all, up to three back, whatever another device does meanwhile. An answer is sent either way, also "Online": else a workout that value had not heard of brings the other back. A button carries which two values it was drawn for (`pairKey`), and does nothing once either has changed.
  The clock never decides, and no two halves are mixed.
- **Three earlier versions stay beside each**, on the device and online.
- **Weights say which lifts are in them** (`knows`: up to this number on the home's list, but for these), not since when: the laptop sends lifts and no weights, and its clock says nothing. A lift that is in
  them only joins the list; one that isn't sets its weights, and the device that saw it sends them (`owed`). When a hand last set each weight is kept too (`hand`): a workout from before then, arriving later, leaves it.
- **A page writes only the numbers it changed** (`saveCoach`): an open page wrote all of them from memory. What a page from before this wrote over them is asked about, never sent.
- **A home emptied, or put back to an older day**, is sent the newer ones again. Each version names the one its device knew (`from`), so an old number sent first is asked about, not taken.
- **An open question waits**: nothing of that group is sent or taken until he answers, whatever else changes.
- **Signed out, it says so where it matters**: at the numbers, in the lifting plan's settings, and as a ride or lift ends: "in this device only".
- **Not sent**: keys, what is said to the coach, pain, energy and tape, why a day was missed, target bands, ride screens, sensors, dinner.

## Options weighed
- One row for all settings: a changed weight and a changed FTP on two devices would become one question about everything.
- Merging field by field, the newest winning: the first plan. A fresh critic ran it: hand-set 45 lb became 40 when an old lift arrived, and no time is kept of a change by hand.
- A row for every change, never replaced: nothing can be lost, but it grows without end, and what is right still has to be asked.

## Consequences
- Pages from before this skip the new kind; this page with the older server says "Will sync later" and keeps everything here. Both go out with the same merge, in whatever order they finish.
- No table changes. "Delete my account" always took every row; its words now say so.
- The laptop names its kinds (`['lift']`), so nothing changes there until it names `set` too and its own server lets it through.
- Known: a workout done on two devices between two rounds can end in a question about working weights. Count these before building any merging.
- Known: numbers equal to the app's own guesses, never dated, aren't sent: clearing the browser gives the same ones back.
- Equipment nobody set on a device takes what another one sets, without asking.
- Tried on made-up weeks (three devices, a cleared browser, a laptop that sends no numbers): an independent reader's 2,100 found eight ways to lose or spread a number; all eight have a test in `test/home-sets.test.js`.
- A second independent reader took only the question and the way back (Dec 27): six more, all fixed and tested. The weight picked online came back changed, the way back went with the next news, and a button gave a newer value than it said.
- Known: after "Delete my account" the next person to sign in on that browser gets its numbers with its rides; the page says so. Someone still signed in or only signed out keeps others off it, as before.
- Known: missed days' reasons don't travel; since Dec 29 the days do, so nobody asks about one twice.

## The same workout on every screen (Dec 29, 2026)
Signed in on both, the owner's phone had Bench at four days a week and his laptop the three-day plan everybody starts with, under a badge that said "Synced just now". This was built and not live. Added before it went:
- **What he set on the phone counts at the first meeting** (`handheld` in `src/home/sets.js`). He lifts with the phone; a laptop has whatever was tried on it. Where the two differ the first time, the phone's stands and nobody is asked; the
  other can be had back on the page You for a week. A phone that still has the plan everybody starts with has no such say (`own`): a new phone, one workout in, is asked. After the first whole round (`met`) a change on either is
  news, and only two changes at once are asked about. Two phones are still asked: nothing says which is his.
- **A sixth row, `today`**: the day picked, the workout ended for good, what the lifter wears, which missed days were answered. The later pick counts, whichever arrives last, and nothing is asked.
- **A plan that is nobody's says so** (`src/strength/whose-plan.js`): signed out "This is a starter plan", with the way to sign in; signed in, the page waits up to 4 s for his own before it shows any day, and says when it didn't come.
- **The lifting page asks as it opens**, not 4 s later, and a second tab hears of it.
- Weighed: field by field, the newest change winning. A critic walked it through the code: seven ways to end up with another weight, "don't count this workout" on the laptop the worst. This one had been tried on 2,100 made-up weeks. A fresh reader of the addition found six more, all closed, each with its test in `test/plan-everywhere.test.js`; 1,000 weeks since lost nothing.
- A workout that began at the app's own guess (its `items` say so) doesn't move a weight he had: that device didn't know it (`fromGuess` in `src/strength/settle.js`).
