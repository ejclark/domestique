# 0061 A paused ride can take a newer version and come back to the same second

- Status: accepted (Eric, Dec 22: live on his yes)
- Date: 2026-12-22
- Structural: a page that loads itself again in the middle of a ride, and what a ride leaves behind for it (`domestique:swap` in the tab's session, laps and totals in the ride log)
- Extends: ADR 0051 (pages update themselves, never mid-ride), 0052 (the ride comes back in its interval). Takes the place of 0059's trial copy and unattended builds, which stay unbuilt

## Context
Eric, Dec 22, on getting a fix while he still rides: "whatever gets the feature over the hump, the easiest, the most efficient, and
fastest", on indoor rides and short demo runs, with no development mode of its own. He says what is wrong on a call, the fix ships
through the usual checks on his yes, and one thing was missing: his phone taking the new version without losing the ride.

## Decision
- **Offered over a pause only**, just above the bar with Pause in it: a tap, or "update" with the mic on. Resume is the no. Resume while the new page is still loading stops it. The page looks as the pause begins and every 10 seconds of it.
- **Riding, Pause says that one waits** (added Dec 22, evening), once every file is on the phone and the version can carry the ride. No button, no question and no sound:
  nothing is wanted of the rider yet, and he chose the research on sounds over a ding for it. The coach says it when he pauses. The page asks for `version.json` (under 1 kB)
  every 30 seconds and walks a new version's files once.
- **Whole before it is offered.** Every file of the version is fetched first, and the service worker keeps each. A half-published
  version, a missing file or a lost signal means no offer, and a signal lost at the tap changes nothing.
- **The ride is written down and read back, then the page loads.** The log holds the readings, the place in the workout, the target as
  last nudged, the rider's own band, the laps and the totals. A note in this tab's session adds hush, the mic and, for a practice ride,
  the ride itself. No room on the phone: it says so, and stays.
- **Back in the same second, still paused.** Zone times, distance, best efforts and the coach's questions and notes go on. The screen and the voice
  name the sensors to tap. The ride asks later how it went (ADR 0058).
- **The note is read once.** If coming back fails, the ride is on the screen with Resume, as after any closed page. A version that
  doesn't start says the ride is kept, and the next working one goes straight back to it, for 15 minutes.
- **The ride's own page** (`ride.html`), loaded again where it stands, never the base address, which is the list of apps (ADR 0057).

## What it rests on
- Chrome hands a sensor to a page only inside a tap, so each of the two takes a tap and a pick, unless the two switches in
  `docs/auto-connect.md` work on his phone. The connection can't be carried across a load.
- **A call and the coach can't both hear him.** Android: "The call always receives audio"; two ordinary apps "can never capture audio at the same
  time", and the other gets silence, not an error (developer.android.com, Sharing audio input, read Dec 22, 2026). So on a call: coach's mic off,
  coach hushed if the call picks it up, and taps for everything. From the documentation, not tried on his phone.

## Options weighed
- Swap changed code or styles with no reload: sensors stay on, but two versions' parts running together is how a ride gets lost. Worth another look for style-only fixes.
- Offer it in a rest too: the sensors would be gone in the middle of it.
- A page that only holds the sensors, with the app inside it: no reconnecting ever, and a far bigger change.

## Consequences
- A closed page now keeps laps too (0052 lost them), and the first second back no longer takes the whole ride's zone time.
- A version whose workout has other steps goes on as a free ride, and says so. The Lab's called-out records start over.
- A replayed ride is never offered one. A group ride's link has to be joined again.
- A practice rider's legs now stop on Pause, and the script waits.
- Rehearsed in the gate (`tools/e2e/swap.mjs`): a 52-minute ride by voice, a 15-minute one through a missing file, no signal, an old page and a
  version that doesn't start, and the three practice rides by tap. A real phone, strap and pedals are still to come.
