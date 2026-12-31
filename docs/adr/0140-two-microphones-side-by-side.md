# 0140 Two microphones side by side, to find out which one hears a lifter on a laptop

- Status: accepted, a trial (the owner found the first test encouraging on Dec 31, 2026)
- Date: 2026-12-31
- Structural: a page of its own, a second service worker with that page as its whole scope, a speech engine that joins the site while it is built
- Extends: 0119 (the hearing test), 0133 (a made-up voice talks to real Chrome)

## Context
Chrome's own listening keeps a line open to a service that is slow at times, and the coach waits with it. A recogniser inside the page has no such line. On made-up workouts
(56 to 112 short orders a room, a computer voice and single words of real people) Moonshine's small streaming model understood 82 of 100 in quiet and 69 beside breath, grunts and iron, Chrome 73 and
59; over music without words Chrome led, 66 to 57, and over a song with words both were poor, 27 to 21. Moonshine had been told the very orders beforehand, which it can use and Chrome can't; without that it
got 73, 64, 46 and 9 of 100. Counts this small are a lean, no proof. Fed the same sound it answered in 0.3 to 0.6 s, Chrome in 0.8 to 1.4. It wrote down three times as many words of a song. It costs 165 MB once, about 1 GB of memory
and up to 0.7 of a processor core, and on a slow virtual Mac it fell behind. None of that says how it hears one lifter, in one room, on one laptop.

## Decision
- **`two-mics.html`: both hear the same line at the same moment.** Ten short orders in quiet, ten others over music, then 15 seconds of music alone. Each is judged by what the lifting page would do
  (`src/strength/heard.js`). Each half has its own answer, from the lines that only one of them got; "clearly" takes more than chance gives once in twenty tries, anything less is "by a little" or the same.
  A second try adds to the first. The new one is told the app's own words to expect, none of the lines.
- **What it can't even out:** Chrome opens the microphone its own way, the new one with the browser's usual echo and noise cleaning. That is how each would run in the app, so that is what is compared.
- **The engine wears the browser's own clothes** (`src/page-ear.js`), so `src/talk-listen.js` serves both. `tools/mic` uses the same file: what was measured is what he tries.
- **Two headers for one page.** The engine's threads need a page that is cross-origin isolated, and GitHub Pages can't send those headers. `two-mics-sw.js` adds them, registered for addresses that begin with
  `two-mics` only: the page, its worker and the engine's files, which start workers too (a worker is served by the helper of its own address, not by its page's).
  The app's own `sw.js` isn't changed and goes on serving every other page.
- **The engine's program (14 MB, MIT) joins the site while a deploy is built** (`tools/hear/fetch.mjs`, checksum pinned). The model comes from its makers on his press, with its size on the button, and the page can delete it.
- **Its worker is a file beside `sw.js`, outside the bundle** (0131): with a second worker in it the bundler gave seven unchanged pieces new names in every build, so each release would have been fetched anew for nothing.
- **A phone is told no** before anything is downloaded: it hasn't the memory. A download that breaks off or stands still says so, and the first test stays where it is.
- **Nothing is recorded.** Chrome's own goes to Google as in every workout; the other one stays on the laptop.
- **He gets there by its address,** or by one line on the first hearing test; it is on no menu.
- **It goes the day it is answered,** with its files and its walk. Its helper stays one release longer, as one that signs itself off: a browser holds on to a helper whose file is gone.

## Rejected
- The headers on the app's own service worker: a fault there would take the ride and the workout with it.
- One microphone after the other: twice as long, and nobody says a line the same way twice.
- A native app: a decision of its own, to be talked over first, and not needed to answer this.

## Consequences
- While this page is open in a tab, `sw.js` can't tell which release another page's worker belongs to (`versionFor`) and asks the network; without signal the 3D lifter's paint is then done on the page itself.
- A change of `sw.js` clears stores it doesn't know, the model among them: it is downloaded once more, and the button says so.
- Each deploy fetches 4 MB and uploads 14 MB more, until the page goes.
