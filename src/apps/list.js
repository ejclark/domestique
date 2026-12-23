/**
 * The front door's apps (ADR 0057): one entry each, in the order they show. To add one, write its entry here and nothing
 * else; test/acceptance/apps.test.js joins an app nobody planned to prove it. An app goes `open` when a stranger can
 * try it with nothing to connect; until then it is listed as "Not open yet", with no link.
 *
 * An app: { id, name, line, pic, go, own, big, pair, open }
 *   id, name  required
 *   line      one short sentence: what it does for you
 *   pic       () => SVG string, drawn by the app's own code so it can't drift from the app; none draws no picture
 *   go        { label, href, note }: where it opens. href must be a page of this site. Its plain address
 *             (ride.html) is the one to bookmark, so nothing is added to it but what starts a demo
 *   own       { label, href }: the app itself, where `go` opens a demo or an example of it (big and pair apps).
 *             It leads: most taps come from someone here to use the app, not to see it shown (Eric, Dec 23)
 *   big       takes the full width, with its button showing (cycling leads: Eric, Dec 22); `go` is a small link under `own`
 *   pair      takes the full width with two doors side by side, `own` first (and the rest of the tile opens it): a page of your own, and an example
 *   open      false: listed, not linked
 */
import { gaugeSvg } from './gauge.js';
import { cardSvg } from '../strength/card.js';
import { moveFor } from '../strength/technique.js';
import { photoPlate, PHOTO } from '../dinner/plate.js';
import { icon } from '../today/draw.js';

export const APPS = [
  { id: 'ride', name: 'Bike coach', line: 'Talks to you while you ride, so you know when to push and when to ease off.', pic: gaugeSvg, big: true, open: true,
    own: { label: 'Ride', href: 'ride.html' },
    go: { label: 'New here? Try a 2-minute demo', href: 'ride.html?play=ride', note: 'No bike needed. Turn your sound on.' } },
  { id: 'lift', name: 'Lifting', line: 'Shows each move and times your rest.', pic: () => cardSvg(moveFor('row'), 0.5, { mode: 'demo' }), open: true,
    go: { label: 'Open Lifting', href: 'strength.html' } },
  // a CC0 photo, since a tile has no room for a credit; every photo in the app has one
  { id: 'dinner', name: 'Dinner', line: 'Two people tap what looks good. It finds what you both want.', pic: () => `<svg class="ap-plate" viewBox="0 0 320 320" aria-hidden="true">${photoPlate(PHOTO.friedrice)}</svg>`, open: true,
    go: { label: 'Open Dinner', href: 'dinner.html' } },
  // where the apps meet: your own day, and a made-up person's (src/apps/example.js) for whoever has none yet
  { id: 'today', name: 'Today', line: 'See them work together: sleep, the ride and the lift in one day.', pair: true, open: true,
    pic: () => `<span class="ap-rail">${['moon', 'bike', 'bell'].map((n) => `<i>${icon(n, 22)}</i>`).join('')}</span>`,
    own: { label: 'My day', href: 'today.html' },
    go: { label: 'Example day', href: 'today.html?from=tour' } },
];
