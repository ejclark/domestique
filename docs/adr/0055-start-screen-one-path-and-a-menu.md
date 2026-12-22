# 0055 The start screen is one path; everything else is a page behind a menu

- Status: accepted (Eric, Dec 22: "everything that's good to ship at your discretion")
- Date: 2026-12-22
- Supersedes: 0026; amends 0012 (its first question stands)

## Context
The owner walked through the live screen (Dec 22): the folds at the foot were "tacked on at the end", "adding to a very
long scroll"; Demo and Build & test had "a lot of overlap"; readiness and the eased targets sat away from the workout
they are about, and "set my numbers" is "just config ... versus the pre-flight hardware checks". A returning rider's
screen measured 2.0 phone screens (412 x 778), and up to five blocks came before Start.

## Decision
- The path is preflight, workout, go. Only what needs an act or a choice stays: it measures 1.0 screen in every state.
  Start holds the foot of the screen, so nothing is reordered by state any more.
- Preflight is hardware. A number shows there only while it is our guess. An unpaired speed sensor waits in Settings.
- One workout block: readiness, the picked workout, and one line with its target and what that rests on. The line opens
  the page it names (power curve and FTP, the rider's numbers, or the band).
- `src/start-pages.js`: everything else is a page with its own address, one at a time, so the phone's Back closes it.
  A section names its page with `data-in`; one without it shows nowhere (a test catches that).
- Every pretend ride is in Demo. Build & test holds only tools for building the app.
- After a break of 4 weeks or more the FTP eases by itself, once, and says so; one tap takes it back; an FTP set since
  the break is never touched (`comeback.js` easeNow). Before, it asked and waited.
- A ride's summary, file, picture and report are the ride's own page: open after a ride, then under Past rides. The start
  screen keeps one line only while a ride has not reached Garmin, as far as the app can tell (`ride-home.js`).

## Options weighed
- Keep the three-way switch and trim each side: the overlap stays, and a mode is one more thing to notice.
- Links along the foot instead of a menu: seen more, but five links are the scroll we came from.

## Consequences
- Hidden menus get used less than links that show (Nielsen Norman Group, 2016, 179 people: 57% against 86% of tasks when
  some links stayed), so nothing a ride needs may move there; `start-pages.test.js` holds that line.
- Past rides and settings cost one tap more.
- `#prefs`, not `#settings`: claude.ai, where previews are shown, keeps that word for itself.
