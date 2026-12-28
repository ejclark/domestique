# 0057 One front door: a list of apps, an example day, and one link for everyone

- Status: accepted (Eric picked the list from three sketches and asked for it live, Dec 22; the base address changed the same day, see Decision)
- Date: 2026-12-22
- Structural: the base address (`index.html`) is the list of apps, and the ride page moved to `ride.html`

## Context
Eric wants one link to point people at: "check out each app ... that we're building up as a product line", which "may also
expand outside of direct coaching", with new ones showing up "as other apps come online". Whoever is caught by one goes
straight in; whoever wants to see them together can. Cycling leads. The live first screen asked a stranger what to do
before saying what this is: two of two simulated visitors left after the demo and found nothing else (1 and 2 of 7).

## Options
- **A list of apps** (chosen). Rated 6 of 7 for finding the rest, by two simulated visitors.
- **A demo ride already playing**, other apps when it ends: clearer at a glance (6 against 5), but Eric found the rest too small.
- **One day in order**: assumes you know what the apps are. It became the second way in instead.
- **A separate link for sharing**: two addresses to keep apart, and a rider who opens the shared one lands in the wrong place.

## Decision
- `src/apps/list.js` is the list, one entry an app; `draw.js` never names one. An entry without `open` shows "Not open yet"
  and no link. A broken entry is left out. A test joins an app nobody planned.
- **Today is an app on the list** (Eric, Dec 22, asked if it should get a tile: "Build it"). It had an address but no door: the
  only way in was the band "See them work together", which opens the example day. The tile takes the band's place, size and
  words, with two doors, "My day" (`today.html`) and "Example day"; a tap anywhere else on it opens My day. Keeping the band
  too would have put two doors to the example day one above the other. An entry with `pair` draws this. A test fails when an
  app page has no plain door.
- The example day is the real Today page on a made-up person's day (`today.html?from=tour`, `example.js`): held in
  memory, never saved, and the visitor's own data is never read. Each stop leads on; what was tried comes back ticked.
- **The base address opens the list for everyone, and each app has its own plain address**: `ride.html`, `strength.html`,
  `today.html`. First version: a phone it knew (a paired sensor, a key, an open ride) was sent on to the ride page. Within
  the half hour Eric was "stuck" there with no way to the rest, and found it "a bit presumptuous to basically march me to
  an app when I go to the base page"; "think of like bookmarks"; "features that are trying to be intelligent tend to be the
  source of frustration". So nothing guesses who is asking (`door.js`), and a test keeps it that way.
- What lived at the base address is looked after. A ride or workout left open shows first on the list ("Back to your ride"),
  read and never changed there. An address that names a part of the ride page (`#past`, `#invite=`, `?mock=icu`) goes on to
  `ride.html`. An old home screen icon opens the list; holding it offers each app (`manifest.webmanifest` shortcuts).
  Saved numbers, rides and sensor permissions belong to the site, not the page, so they carry over.
- Every build answers at `ride.html` and at `apps.html`, the list's first address, a rollback to an older commit too
  (`build-site.sh`). The smoke ride and the picture tools open `ride.html`.
- Every app shows "All apps" at the top right (`from.js`), on a line that was there anyway; on the tour it says "The example
  day". Never on a live ride.
- **Riding leads, the demo follows** (Eric, Dec 23). The cycling tile was
  built around a stranger's first visit: its green button, and the tile around it, started the demo, and your own ride was the
  quiet second choice. Most taps come from someone there to ride, every day; a stranger needs the demo once. So the green
  button says "Ride" and opens `ride.html`, as does the rest of the tile, and the demo is a text link under it. `own` now leads
  for every app that has one, as it did on Today. The ride page's first-visit question follows: "Set up my bike" is first and
  green, "Show me a ride" second (this replaces ADR 0012's order). Tests fail if the demo is first, bigger or filled again.
- The demo starts from its link's own tap where the browser counts it (Chrome does); where it doesn't, one more tap starts it.
- A stranger's words: no watts or zones on the gauge or the example day. Every simulated visitor shown them stumbled there.
- **The tiles are windows into the page's own night** (owner's pick of two takes, Dec 27, 2026). A picture and a name each: the first
  app large with its button, the rest three in a row, all on a phone's first screen. What a small tile does is said aloud (its label) and no longer
  shown; the cost is a stranger who has only a picture and a name. The gauge and the lifter drawing left the page with their code. `pair` now means: the tile opens
  your own page, the example is a small link under the tiles.

## Consequences
- The checks behind this are simulated, two visitors a screen. Real people opening the link decide.
- The demo ride itself still shows watts and zones, with one line that explains them.
- A stranger who taps the Today tile's words lands on their own empty day, not the example, as the band did; the example is a link under the tiles.
- A stranger who taps the big button or the picture lands on the ride page's question, not in a demo: one more tap for them.
- A rider is one tap further from Start than before, unless they bookmark `ride.html`.
- With no signal, the ride page opens only on a phone that has opened `ride.html` once since the move.
- Open branches that edit `index.html` need that edit moved to `ride.html`.
- Reversal: `git mv ride.html index.html` and the list back to `apps.html`; keep `ride.html` answering, since it is bookmarked.

## Change, Dec 25: the mark is the way home
"All apps" with an arrow, to the right of the app's name, read as a breadcrumb the wrong way round. Every app now has the mark as a home
button at the top left, its name beside it, said and shown on hover as "Home, all apps" (`src/apps/from.js`). The tour keeps "The example day" at the
right. Five simulated readers were asked how to reach the cycling app: all five pressed the mark, none surely (2 to 3 out of 7) because it didn't look
pressable, so it got a button's edge and fill after that. Not read again since. Reversal: `barHtml('apps')` in `from.js` and the label back in `BACK`.
