# 0046 One open ride at a time: Done keeps it, New ride deletes it, a closed page loses nothing

- Status: accepted (Eric, Dec 22: "Put it live")
- Date: 2026-12-22
- Structural: when a ride moves from the live log to Past rides, and the log's own standing (`open`, `dropped`, `filed`)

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

The first build marked rides under 10 minutes as tests. Eric, Dec 22: Peloton warm-ups and cool-downs run 5 to 15 minutes
and count, and "I'm going to only ever have one ride at a time that I care about": a test he would "abandon... and delete
it. And then like write it over with a new ride".

## Decision
- **A ride is open until the rider says what becomes of it.** Stop, or opening the app on a ride a closed page left, shows
  one screen (`src/finish.js`): the time over the ride's shape, three numbers, and Done, Resume, New ride. Start can't be
  tapped over an open ride, and it waits however long he's away.
- **Done keeps it, whatever its length.** Only then does it reach Past rides, records, averages and "last time"
  (`src/ride-keep.js`), so hopping in and out touches nothing.
- **New ride deletes it.** The log is only written over when the next ride starts, so Undo works until then.
- **Resume** in the same page carries on the workout step, laps and totals.
- If saving a kept ride fails, the app says so, the log stays, and it is filed the next time the app opens. Start sets
  such a log aside instead of writing over it.
- Rides already in Past rides are never touched. The page asks the browser for persistent storage; it decides by itself.
- The Garmin file is offered only as "if your watch didn't record this ride", so his record isn't doubled.

## Options weighed
- Length decides test or ride (built first): wrong for warm-ups and cool-downs, and one more thing to check at each Stop.
- Save everything and tidy later: a pile of tests in the way, and records to take back.
- Delete without Undo: one stray tap ends a 90-minute ride.

## Consequences
- A ride is on this phone only, in one place, until Done. That is where it was before; what changed is that nothing writes
  over it.
- After the page closed, Resume and Done know the ride but not the workout it followed: it goes on as a free ride. Next.
- Undo lasts until the next start or until the page closes; after a reload the deleted ride is out of reach.
- Records his earliest pilots set stay: a saved record doesn't say which ride set it. A real ride beats them soon.
- Later, when he wants comparisons: match Past rides to his Garmin rides by time and show the pair as one.
