# 0047 Today is one list that every system joins, on its own page until he has used it

- Status: accepted for the page as an explore build (the owner tapped the sketch, chose Day as the first view, and said "Build it"); on the front door since Dec 22, at his word (ADR 0057)
- Date: 2026-12-22
- Structural: a new page (`today.html`), a shape every system hands its items over in, and one new key on the phone

## Context
The owner, Dec 22: "The today screen is a starting point for integrating all systems into a singular view that organically
fits together", and "consider that into the page design to plan ahead and avoid getting pigeon holed". Calendar, to-dos,
trips and rewards may join later. From four sketches he joined three as zoom levels ("fly at different altitudes"): a
week, the day in order, one thing at a time. This is the day and one thing, for sleep, a lift, a ride and work hours.

## Options
- **One item shape, one list, the page draws items** (chosen). A test joins a made-up dinner with no edit to the page.
- **A card per system** (sleep card, ride card, lift card): each new system needs its own spot, which is the pigeon hole.
- **Put it on the start screen now**: the ride page's start is due a redesign after his first real ride; too early.
- **Read his calendar for the week**: needs a sign-in and shows more than this page needs. Typed hours first.

## Decision
- `src/today/day.js` owns the shape and picks what leads: the latest open item whose time has come (30 minutes ahead
  counts, our own number), else the first. Nothing is called missed; it stays open. It never asks what kind an item is.
- `src/today/systems.js` lists the systems. A system earns its place only if it changes what he does today, and hands over
  nothing when it has nothing to say. One that throws is left out and the rest still shows.
- At most three reasons on one thing: what others lend it (sleep), whether it fits before the next, then its own facts.
- His usual week is typed once and kept on this phone (`domestique:week`). Until then the page doesn't guess: it asks, and
  that is the only filled button. The page writes nothing else; a new phone's lifting program doesn't start by looking.
- The views live in the address (`#one-lift`, `#week`), so the phone's back gesture steps out.
- The body on a lift shows what that lift trains (most lit, the rest half lit). The lifting page's map shows the week.
- A short test ride doesn't end the day: today's kept rides together must reach half the planned length, or 20 minutes when
  there is none (our own numbers). A lift picked on the body map is extra; the program's day stays open.
- Sleep is Garmin's, read from intervals.icu with the key saved on the ride page. No reading, no row. An hour
  between reads, as on the ride page.

## Consequences
- Usual hours are not his real calendar: a day off needs the "Back at work on" date, and a moved meeting is not seen.
- A ride counts as done today only when it was kept on this phone. A Garmin ride without the app does not tick it yet.
- The week view, moving a session, and everything else on the ranked list wait until he has used this one.
- Reversal: delete `today.html`, `today.css`, `src/today/`, its test and the word in `build-site.sh`; the kept key is harmless.
