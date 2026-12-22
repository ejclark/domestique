# 0045 Finish on one screen, keep every ride, and keep tests apart

- Status: proposed (built on a branch; goes live on Eric's yes)
- Date: 2026-12-22
- Structural: how a ride moves from the live log to Past rides, and a new field (`kind`) on a stored ride

## Context
Eric, Dec 22: "The experience for completing and storing completed rides should be considered and smothed out ahead of
time.. because we are stopping and starting many rides for testing purposes". Walking every way a ride ends, on a
simulated Pixel 6 at main 1746d7c:

| Ending | What happened |
|---|---|
| Page closed mid-ride, opened 45 minutes later | no word of it, and the next Start wrote over the only copy: **ride lost** |
| Closed, opened 5 minutes later, Start tapped instead of Resume | **ride lost** |
| Save at Stop fails (store full) | nothing said; lost at the next Start |
| Stop | the start screen, with the summary 280 px below the first screen |
| 40-second test | "Your ride so far is saved" on the button; not saved, yet it set 10 s and 30 s records |
| Stop by accident | no way back; the workout is gone |
| Two short rides a minute apart | both full rides: averages, "last time" and trends |

## Decision
- **No ride is lost** (`src/ride-keep.js`). The live log stays in localStorage until the ride reads back whole from Past
  rides. Unfiled logs are filed when the app opens; Start sets an unfiled one aside instead of writing over it.
- **Every ride with a reading is kept.** Under 10 moving minutes the app calls it a test, and one tap changes that, on the
  finish screen or later (`src/ride-kind.js`). Only the rider's own choice is stored; the guess is worked out on reading,
  so old rides follow the rule untouched. Tests sit in their own fold and count toward nothing: records, averages, trends,
  "last time". Readiness reads only Garmin's numbers, so tests never reached it.
- **Stop opens one finish screen** (`src/finish.js`): the time over the ride's shape, three numbers, Ride or Test, one main
  button. The summary is a tap away. A test with coach talk leads with Copy report.
- **Keep riding for 10 minutes**: same ride, workout step, laps and totals. Its records are taken back and counted again
  whole at the next Stop.
- Nothing here deletes a stored ride. The page asks the browser for persistent storage; it decides without asking anyone.
- The Garmin file is offered only as "if your watch didn't record this ride", and not for tests, so his record isn't doubled.

## Options weighed
- Ask "test or ride?" at every Stop: a question each time, on the rides he does most.
- A test mode switched on before the ride: forgotten, and then the wrong way round.
- 5 minutes as the line: his tests run longer. 20: hides short classes. 10 is our guess; watch how often he changes it.
- Delete tests after a while: not ours to do.

## Consequences
- A ride filed from its log alone reads as a free ride: the log doesn't hold the workout. Same for Keep riding after a
  reload. Next slice.
- Records his earliest pilots set stay: a saved record doesn't say which ride set it. A real ride beats them soon.
- Next: match Past rides against his Garmin rides by time and show the pair as one; a way to find an old ride by picture.
