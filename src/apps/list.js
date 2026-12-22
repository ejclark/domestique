/**
 * The front door's apps (ADR 0057): one entry each, in the order they show. To add one, write its entry here and nothing
 * else; test/acceptance/apps.test.js joins an app nobody planned to prove it. An app goes `open` when a stranger can
 * try it with nothing to connect; until then it is listed as "Not open yet", with no link.
 *
 * An app: { id, name, line, pic, go, big, open }
 *   id, name  required
 *   line      one short sentence: what it does for you
 *   pic       () => SVG string, drawn by the app's own code so it can't drift from the app; none draws no picture
 *   go        { label, href, note }: where it opens. href must be a page of this site. Its plain address
 *             (ride.html) is the one to bookmark, so nothing is added to it but what starts a demo
 *   own       { label, href }: the app itself, for someone who has the gear (big apps only)
 *   big       takes the full width, with its button showing (cycling leads: Eric, Dec 22)
 *   open      false: listed, not linked
 */
import { gaugeSvg } from './gauge.js';
import { cardSvg } from '../strength/card.js';
import { moveFor } from '../strength/technique.js';
import { photoPlate, PHOTO } from '../dinner/plate.js';

export const APPS = [
  { id: 'ride', name: 'Bike coach', line: 'Talks to you while you ride, so you know when to push and when to ease off.', pic: gaugeSvg, big: true, open: true,
    go: { label: 'Try a 2-minute ride', href: 'ride.html?play=ride', note: 'No bike or sensors needed. Turn your sound on.' },
    own: { label: 'Ride with my own bike', href: 'ride.html' } },
  { id: 'lift', name: 'Lifting', line: 'Shows each move and times your rest.', pic: () => cardSvg(moveFor('row'), 0.5, { mode: 'demo' }), open: true,
    go: { label: 'Open Lifting', href: 'strength.html' } },
  // a CC0 photo, since a tile has no room for a credit; every photo in the app has one
  { id: 'dinner', name: 'Dinner', line: 'Two people tap what looks good. It finds what you both want.', pic: () => `<svg class="ap-plate" viewBox="0 0 320 320" aria-hidden="true">${photoPlate(PHOTO.friedrice)}</svg>`, open: true,
    go: { label: 'Open Dinner', href: 'dinner.html' } },
];

/** Where the apps are shown working together: an example day on the Today page (src/apps/example.js). */
export const TOUR = { href: 'today.html?from=tour', label: 'See them work together', line: 'Sleep, the ride and the lift on one example day.' };
