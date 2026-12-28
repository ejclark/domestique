# 0046 One open ride at a time: Save keeps it, Discard deletes it, a closed page loses nothing

- Status: accepted (Eric, Dec 22: "Put it live")
- Date: 2026-12-22; discarding added the same day (see the end)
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
  one screen (`src/finish.js`): the time over the ride's shape, three numbers, and Save ride, Resume, Discard. Start can't be
  tapped over an open ride, and it waits however long he's away.
- **Save keeps it, whatever its length.** Only then does it reach Past rides, records, averages and "last time"
  (`src/ride-keep.js`), so hopping in and out touches nothing.
- **Discard deletes it.** The log is only written over when the next ride starts, so Undo works until then.
- **Resume** in the same page carries on the workout step, laps and totals.
- If saving a kept ride fails, the app says so, the log stays, and it is filed the next time the app opens. Start sets
  such a log aside instead of writing over it.
- Rides already in Past rides are only ever taken out by his own tap (below). The page asks the browser for persistent storage; it decides by itself.
- The Garmin file is offered only as "if your watch didn't record this ride", so his record isn't doubled.

## Options weighed
- Length decides test or ride (built first): wrong for warm-ups and cool-downs, and one more thing to check at each Stop.
- Save everything and tidy later: a pile of tests in the way, and records to take back.
- Delete without Undo: one stray tap ends a 90-minute ride.

## Consequences
- A ride is on this phone only, in one place, until Save. That is where it was before; what changed is that nothing writes
  over it.
- After the page closed, Resume and Save know the ride but not the workout it followed: it goes on as a free ride. Next. (Resume since Dec 22, ADR 0052; Save since
  Dec 26: the log's own place, laps and totals give the workout, its intervals and the time on target back, `workoutOf` in `src/ride-place.js`.)
- Undo lasts until the next start or until the page closes; after a reload, Past rides can put the ride back for a week.
- Records his earliest pilots set stay until he discards the rides that set them.
- Later, when he wants comparisons: match Past rides to his Garmin rides by time and show the pair as one.

## Discarding (Dec 22; Eric: "Put it live")
Eric, testing at his desk: "I thought we added a way to essentially discard or abandon a ride"; "the ability to discard rides is
going to be something that we want sooner than later". The buttons said Done and New ride. He went looking for a delete at the
foot of a past ride, where "Delete it" wiped the coach's report and left the ride.

What left the rides, walked on a simulated Pixel 6 with a strap and pedals sending: every page, the front door, the demos and
the way back start nothing. What did: Start ride comes up right under New ride (and under Done on a ride left open), so a double
tap started another; and a ride left unanswered opens with a big Resume each time.

- **The words are Save ride and Discard**, the same word wherever a ride can go: the finish screen, each row of Past rides, the
  foot of a ride's summary. Under Stop: "Then save it or discard it". The page ignores taps for 0.7 s after the finish screen.
- **One delete, not two** (Eric): the ride takes its own part of the coach's report along. The report's own delete is in Settings only.
- **Every saved ride has its report** (Eric, Dec 22: he'll send the ride's log when something doesn't work, and expects one with
  each ride). The report itself keeps the last few sessions; a saved ride now carries its own part in Past rides, copied from
  the foot of its summary. In IndexedDB, not localStorage, whose 5 MB the ride under way needs: at most 75 KB beside some 700 KB of
  readings for 90 minutes. Settings' delete leaves those copies, and the page says so; Discard takes them.
- **One ride, one report** (Dec 22): a ride picked up after an update, a closed page or a stop goes on in its own session of the
  report (`goOn` in `src/talk-log.js`), and Copy report is on the finish screen after a reload too, before Save or Resume.
- **One tap, Undo in its place.** The row stays where it was. A week long the ride is under "Discarded (n)", then it leaves the
  phone. A week is our pick. A ride discarded at the finish goes there too, so a closed page no longer ends its Undo.
- **What it set goes with it.** Averages, trends, "last time" and the list read only kept rides. A best goes back to the best of
  the rides still kept, or to what the ride itself had beaten if that is higher (it may be older than the kept rides). Put back, it all counts again.

Weighed: "are you sure" (a tap on every one of many); select several (a mode, for a list this short); a Discard beside Pause
(a third button mid-effort; the finish screen is one hold away).

Gets harder: a kept ride can still say "up from 300 W" about a ride since discarded; and if that ride left the phone first,
discarding the later one brings its 300 W back, undated. No voice for it: the mic is off once the ride stops.
