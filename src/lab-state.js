/**
 * What the Lab remembers, with no page in it: the experiments and which ones this phone is trying (ADR 0068). Each has its
 * own switch in Settings, Experiments, and there is no switch over them all: nothing on means the ride screens are the
 * clean app. An experiment that runs shows in the spot it would live in, marked with the beaker.
 */

import { phone } from './saved.js';
import { K } from './saved-keys.js';

/** Each experiment's own pick, {id: true}. */
const KEY = K.lab;
/** From when the Lab had a switch over everything: 'off' meant that nothing ran, whatever was picked. Still written, so an older page reads the same picks after a rollback. */
export const MODE_KEY = K.labMode;
const VIEW_KEY = K.view;

/**
 * An experiment on trial has one name, used everywhere (it fits the view switcher too), and its words in Settings:
 * `line` in the list; `what` and `note` once opened; `where`, the spot on the ride screens it shows in (experiments.js
 * SPOTS); `exit`, what it has to prove, by when, and else what. The ones that left keep a name and what they were.
 */
export const EXPERIMENTS = [
  { id: 'wind', name: 'Headwind cost', purpose: 'How much speed and power the wind takes. Outdoors it needs a wheel sensor; in a demo it pretends an 8 mph headwind.' },
  { id: 'partner', name: 'Pretend partner', line: 'A made-up rider, Alex, rides along with you', where: 'Its own screen', what: 'See your effort next to someone else\u2019s, without needing a friend there.', note: 'Alex\u2019s numbers are always pretend.', exit: 'nothing of its own: it is decided together with Friend\u2019s phone, else it stays in the demo only.' },
  { id: 'stroke', name: 'Pedal stroke', purpose: 'Where in each pedal stroke you push hardest, in degrees past the top.' },
  { id: 'ghost', name: 'Ghost of your last interval', purpose: 'From interval 2 on, the last interval\'s power runs as a faint dashed line behind yours in the trace.' },
  { id: 'drift', name: 'Heart-rate creep tip', purpose: 'On a ride with no plan, after 20 minutes: when heart rate climbs 5% or more for the same power, say so with a tip.' },
  { id: 'lanes', name: '90-second lanes in Focus', purpose: 'Power, heart rate and cadence as lines over the last 90 seconds, in place of the zone bars.' },
  { id: 'facts', name: 'Learn the zones as you ride', purpose: 'On an easy stretch the coach says one short fact about a zone, from Coggan\'s power levels. Now a switch in What the coach says.' },
  { id: 'records', name: 'New bests', purpose: 'The coach says so when you beat your best power for a minute or longer. Now a switch in What the coach says.' },
  { id: 'pivots', name: 'Quick choices', line: 'When it gets hard, asks: rest, or push on?', where: 'Above Pause', what: 'At a turning point in a workout, two big buttons come up: rest now or push on, or one more minute when you are strong.', note: 'The app picks the moment by its own rules. No study backs them yet.', exit: 'by the 3rd workout with it on, most are answered, the moment felt right and each rule has a source; else it goes, or keeps only "rest now".' },
  { id: 'carry', name: 'Carry difficulty', purpose: 'Starts a workout at the level your last ride of it ended on. Now a question on the workout, asked when it applies.' },
  { id: 'link', name: 'Friend\u2019s phone', line: 'Link two phones first, then ride with a friend', where: 'Its own screen', what: 'Scan each other\u2019s code, and each phone shows how hard you both are riding.', note: 'Same Wi-Fi. Link the phones before you start the ride.', exit: 'by the first ride with someone else, or Jan 31, two real phones finish a ride linked; else it goes.' },
  { id: 'trial', name: 'Stamina', line: 'Shows how long you could keep this effort up', where: 'Its own screen', what: 'A ring empties as you tire, and steps beside it show how hard you are working.', note: 'An estimate. Needs a bike or pedals that measure power.', exit: 'by the 3rd ride with it on, riders swipe to it over Power; else it goes.' },
];

/**
 * The lab exists to find the pieces to adopt and the pieces to drop (Eric, Dec 20), so every experiment leaves by a door,
 * each verdict dated with its evidence in docs/adr/0027-lab-exits.md and 0068:
 *   GRADUATED  earned a place: always there
 *   RETIRED    dropped: always off, code kept until a cleanup
 *   CHOICES    a matter of taste, not a trial: a setting of the app, or a question it asks (says.js, carry.js)
 */
export const GRADUATED = new Set(['ghost', 'facts']);
export const RETIRED = new Set(['wind', 'stroke', 'drift', 'lanes']);
export const CHOICES = new Set(['records', 'carry']);

const ORDER = ['pivots', 'trial', 'link', 'partner'];
const place = (e) => (ORDER.includes(e.id) ? ORDER.indexOf(e.id) : ORDER.length);
/** The experiments on trial, in the order Settings lists them; a new one last. */
export const WAITING = EXPERIMENTS.filter((e) => ![GRADUATED, RETIRED, CHOICES].some((door) => door.has(e.id))).sort((a, b) => place(a) - place(b));

/** What this phone saved, as it stands: {id: true}, and nothing for a phone whose Lab was switched off. @param {Storage} [storage] @returns {Record<string, boolean>} */
export function savedPicks(storage = phone) {
  if (storage?.getItem(MODE_KEY) === 'off') return {};
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? '{}');
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
}

/**
 * Which experiments on trial this phone has on. One from before keeps what ran: with the Lab switched off, none; and a ride
 * page left on the power trial, from before it was an experiment, keeps that.
 * @param {Storage} [storage] @returns {Record<string, boolean>}
 */
export function labPicks(storage = phone) {
  const saved = savedPicks(storage);
  const picks = Object.fromEntries(WAITING.map((e) => [e.id, saved[e.id] === true]));
  if ((storage?.getItem(MODE_KEY) ?? null) === null && storage?.getItem(VIEW_KEY) === 'power') picks.trial = true;
  return picks;
}

/** Keep the picks on this phone; what an older page saved beside them stays. @param {Record<string, boolean>} picks @param {Storage} [storage] */
export function savePicks(picks, storage = phone) {
  const all = { ...savedPicks(storage), ...picks };
  try {
    storage?.setItem(KEY, JSON.stringify(all));
    storage?.setItem(MODE_KEY, 'on');
  } catch { /* the phone is full or blocked: they hold until the page closes */ }
}

/** @param {Record<string, boolean>} picks what runs, by experiment: a graduated one always, one that left never */
export const running = (picks) => Object.fromEntries(EXPERIMENTS.map((e) => [e.id, GRADUATED.has(e.id) || (WAITING.includes(e) && picks[e.id] === true)]));

/** What runs on this phone. @param {Storage} [storage] @returns {Record<string, boolean>} */
export const loadLab = (storage = phone) => running(labPicks(storage));

/** Whether any experiment is on. @param {Storage} [storage] */
export const trying = (storage = phone) => Object.values(labPicks(storage)).some(Boolean);
