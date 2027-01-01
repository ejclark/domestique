# 0146 Which day it is has one answer

- Status: accepted
- Date: 2026-12-31

## Context
Nineteen files worked out a day for themselves, in four ways: the phone's calendar, the day in Greenwich, midnight by hours, and a day of lifting that ends at 3 at night. Each was right where it stood. Side by side they weren't: a
workout at half past midnight was today's on the start screen and tomorrow's on the body map, and a ride after 6 PM in Iowa was kept under the next day.

## Decision
- **`src/day.js` works it out, and no other file does.** Two days have a name. `localDay` is the calendar's: Garmin files sleep and rides under it. `liftDay` ends at 3 at night: every "today", "that day" and "that week" of a workout goes by it.
- **Rides and sleep stay on the calendar's day.** Ending them at 3 would part them from Garmin, the source of truth (ADR 0004).
- **The release stops a second sum**: `test/lessons/a-day-of-its-own.js` looks over the whole app for each way of working out a day, those that stood here and some nobody has used yet.
- **The release stops the wrong one of the two in Lifting**: in `test/day.test.js` a workout's own moment never goes by the calendar without being named with why, and `test/acceptance/lift-today.test.js` plays late nights and holds Your progress, the week,
  the body map, what is still taught and the biggest day to one answer.
- `greenwichDay` is for the edge of a range asked of a service. Who may ask for it is a list in the test.
- **Nothing saved is rewritten.** Workouts are kept by their moment, so what changes is how a late one is read from now on. Rides kept under the next day before this stay there; only the order of steady rides reads it.

## Options weighed
- One day for everything: either rides stop matching Garmin, or a workout that ends at 12:20 is two days.
- A helper in each product line: that is how it came to nineteen.

## Consequences
- A plan's day is handed on as its midnight, and by `liftDay` midnight is still the evening before. Whoever passes such a day to something that asks for a moment passes `noonOf(day)`.
- Not seen: a day worked out by a library, and two ride screens that ask for different ones of the two.
- The usual week (Today) asks for lifting days only of a plan that has none of its own; the hour is asked of everybody.
