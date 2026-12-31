# 0128: A second screen follows the workout open on the phone

- Status: accepted (the owner, Dec 29 and 30, 2026: he lifts with the phone and wants "the full screen" of that workout on the laptop and TV; the phone mirrored there is a phone-shaped strip)
- The account keeps finished lifts and the plan (ADR 0067, 0127), an open workout stayed on its phone (ADR 0052)

## Decision
- **One row a person on the home online** (`live`, `home/migrations/0004-live.sql`): how the open workout stands, replaced whole as it changes, deleted when it is over. The phone writes, everybody else only reads (`src/strength/second-screen.js`).
- **The laptop's own Lifting page is the second screen.** Signed in, showing the first screen and with no workout of its own, it draws the phone's workout on the workout's own screens, from a session that stands where the phone's does. It makes no sound, keeps
  nothing and has nothing to press but "Show the plan".
- **It asks once a second** while a workout is on and the page shows; every 2 s after 3 quiet minutes, every 10 s after 10. With none on: every 5 s, every 30 s after 10 minutes with nobody at it, never after 2 hours until somebody is back. A page left open overnight
  asks under 400 times; an hour followed is about 3,600 of the 100,000 requests a day Cloudflare's free plan has (its limits page, read Dec 30).
- **Both clocks agree** by the least difference seen between the phone's word of the time and the home's, and the quickest answer the screen had. Only moments are sent, so the rest runs on by itself between two answers.
- **By name what goes** (`STEP`, `ITEM`, `DONE`, `STANDS`): never what hurts, a lift held light for it, a set cut short, or what the coach said.
- **A device never follows the workout it began** (`liftOwn`, Dec 31): it shows the way to carry on. Before, a laptop he lifted on, loaded again, followed itself and had nothing to press.
- **The word in the clock's place goes too** (`waits`, Dec 31): while the phone waits for "ready" its clock stands, and a clock that ran on here would begin a set that nobody begins.
- **A workout whose times move and nothing else** (its page open behind it) is told less and less often, and one that lost the screen to a later workout stays quiet until something is done in it: an outside reader measured 1,200 questions in ten minutes from each.
- Signing out on any device takes the row away; a phone still lifting puts it back within 20 s.
- A phone not heard for a minute: the screen says since when. Half an hour: back to the plan. A workout begun later wins; an older one only once that has been silent for two minutes.

## Weighed
- **Casting from the phone's page**: Chrome on Android opens only Cast receiver apps registered with Google (an account and a fee), and a video element's own casting shows video only. The laptop's tab can be cast from Chrome's menu, and now follows.
- **A socket (Durable Object) or WebRTC**: sooner than a second, and a second kind of storage and rollback to look after. Once a second is what a rest clock needs.
- **Two-way, buttons on the TV**: left out. One device counts a lift (ADR 0052).
