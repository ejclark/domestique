/**
 * The front door's apps (ADR 0057): one entry each, in the order they show. To add one, write its entry here and nothing
 * else; test/acceptance/apps.test.js joins an app nobody planned to prove it. An app goes `open` when a stranger can
 * try it with nothing to connect; until then it is listed as "Not open yet", with no link.
 *
 * An app: { id, name, line, pic, go, own, big, pair, open }
 *   id, name  required
 *   line      one short sentence: what it does for you
 *             (said to a screen reader where the tile shows a picture instead); short: fewer words, for the big tile
 *   pic       () => HTML string: a night photo (icons/tile-<id>.webp, docs/front-door-picture.md) or a drawing; none draws no picture
 *   go        { label, href, note }: where it opens. href must be a page of this site. Its plain address
 *             (ride.html) is the one to bookmark, so nothing is added to it but what starts a demo
 *   own       { label, href }: the app itself, where `go` opens a demo or an example of it (big and pair apps).
 *             It leads: most taps come from someone here to use the app, not to see it shown (Eric, Dec 23)
 *   big       takes the full width, with its button showing (cycling leads: Eric, Dec 22); `go` is a small link under `own`
 *   pair      two doors: the tile opens `own`, a page of yours, and `go`, an example, is a small link under the tiles
 *   open      false: listed, not linked
 */
/** The app's own window into the night the page stands in: scenery, so it says nothing. */
const night = (id) => () => `<img src="icons/tile-${id}.webp" alt="" decoding="async">`;

export const APPS = [
  { id: 'ride', name: 'Bike coach', line: 'Talks to you while you ride, so you know when to push and when to ease off.', short: 'Talks to you while you ride', pic: night('ride'), big: true, open: true,
    own: { label: 'Ride', href: 'ride.html' },
    go: { label: 'New here? Try a 2-minute demo', href: 'ride.html?play=ride', note: 'No bike needed. Turn your sound on.' } },
  { id: 'lift', name: 'Lifting', line: 'Shows each move and times your rest.', pic: night('lift'), open: true,
    go: { label: 'Open Lifting', href: 'strength.html' } },
  // its photo is credited at the foot of the page (index.html)
  { id: 'dinner', name: 'Dinner', line: 'Two people tap what looks good. It finds what you both want.', pic: night('dinner'), open: true,
    go: { label: 'Open Dinner', href: 'dinner.html' } },
  // where the apps meet: your own day, and a made-up person's (src/apps/example.js) for whoever has none yet
  { id: 'today', name: 'Today', line: 'See them work together: sleep, the ride and the lift in one day.', pair: true, open: true,
    pic: night('today'),
    own: { label: 'My day', href: 'today.html' },
    go: { label: 'See an example day', href: 'today.html?from=tour' } },
];
