# 0057 One front door: a list of apps, an example day, and one link for everyone

- Status: accepted (Eric picked the list from three sketches and asked for it live, Dec 22)
- Date: 2026-12-22
- Structural: a new page (`apps.html`), and what the bare address opens on a phone the app doesn't know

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
- "See them work together" opens the real Today page on a made-up person's day (`today.html?from=tour`, `example.js`): held in
  memory, never saved, and the visitor's own data is never read. Each stop leads on; what was tried comes back ticked.
- The bare address opens the front door only when the ride page would have asked its first question (`entryOf` says
  `choose`). A paired sensor, a number of one's own, a key, an open ride or setup begun means a rider, who lands on the
  ride page. Any address with a page, a query or a hash is left alone, so checks open `index.html` by name; so is a link
  followed from another page of this site. Tracking tags a shared link picks up (`fbclid`, `utm_*`) don't count as a query.
- Pages opened from the front door show the way back (`?from=`, `from.js`). Opened any other way they are unchanged.
- The demo starts from the tile's own tap where the browser counts it (Chrome does); where it doesn't, one more tap starts it.
- A stranger's words: no watts or zones on the gauge or the example day. Every simulated visitor shown them stumbled there.

## Consequences
- The checks behind this are simulated, two visitors a screen. Real people opening the link decide.
- The demo ride itself still shows watts and zones, with one line that explains them.
- A returning visitor who only watched the demo sees the front door again, by design.
- Reversal: drop the `door.js` line from `index.html` and the bare address is the ride page again; delete `apps.html`,
  `apps.css`, `from.css` and `src/apps/` to remove the rest.
