# 0148 The views share what a reading says and how a clock runs, not how they look

- Status: accepted
- Date: 2026-12-31

## Context
Each ride view draws the same few facts in its own way, and that is meant: how a view looks is a matter of taste (ADR 0025). What it says was each view's own too. Minutes and seconds were written by eight functions, most of them counting
minutes on past the hour; time left was rounded down in some and to the nearest second in others; a number was held against its target before rounding in some and after in others; and the cap for a phone that slept stood in twelve lines, six of which ran
backwards when the phone's clock did. Fed the same made-up moment, the views disagreed on the time left, the zone, which way to go, and on whether there was a reading at all (`test/kit/moments.test.ts` fails in all four of its parts on the version before).

## Decision
- **`src/kit/time/clock.ts`** writes every clock: `left()` for time to go, `gone()` for time past, `length()` and `lengthSaid()` for how long something lasts. `ran()` is the one place that says what a late look at the clock adds: the time by the phone's own clock,
  five seconds at most, never less than none.
- **Time left goes by the nearest second**, on the screen, in the ticks and in the voice. A ride draws once a second, a few milliseconds early or late: rounding down or up then skips a second or holds one.
- **`src/kit/read/reading.ts`** says whether there is a reading, and where it is against its target. A number is judged as it is shown. No reading is a dash and is never called easy; nought watts is a reading, a heart at nought is a strap off the skin.
- **A handmade one stops the release** (`test/kit/time.test.ts`, `test/kit/read.test.ts`): the message names the function to take, and where to write why none fits. What is on purpose is named there, a reason each.
- **The release asks the views**: `test/kit/moments.test.ts` compares what ten drawings say of the same moments, and `tools/e2e/readings.mts` walks the swipe line of a running ride with sensors that fall silent and a phone that sleeps. `readings-plants.mts` puts a view out of step.

## Options weighed
- One shared gauge for all views: it would take away what makes them different, which is the point of having them.
- The words for "push" and "ease" in one place as well: the views say them in the space they have, and blind riders read each of them. Only the way they point is held together.
- Time left rounded up, as lifting does: lifting looks four times a second, a ride once, where it would hold a second now and then.

## Consequences
- A ride's clocks still give a sleeping phone five seconds, so ride and step stay together and behind the wall clock: nobody knows that he rode.
- A ride that is over is told in minutes past the hour, "90:00" (`rideLength()`), since its frozen questions ask for it so; the tiles under it say 1:30:00.
- The coach judges the reading before rounding, so when it speaks is as it was. It can differ from the screen by half a watt.
- Ridden easier than asked, a cool-down is fine everywhere, as a rest is: views, coach and the story after the ride ask `easierOk` (`src/plan.ts`). It has a ceiling and no floor, so nobody is told to push while cooling down.
- Lifting keeps rounding time left up: it looks four times a second and its own clock (`session.ts`) counts so. The writing is the kit's.
