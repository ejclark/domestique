/**
 * What the Lab remembers, with no page in it: the experiments, which ones a
 * rider picked, and the one switch over them all (ADR 0064).
 *
 * The Lab is a mode (Eric, Dec 22: "a mode modality that you can jump into",
 * so experiments "can be viewed kind of in the spot that they might actually
 * live"). Off, every experiment is off and the ride screens are the clean
 * app; the picks are kept for the next time it is on.
 */

/** Each experiment's own pick, {id: true}. */
const KEY = 'ride-coach:lab';
/** The switch over all of them: 'on' or 'off'. */
export const MODE_KEY = 'ride-coach:lab-mode';
const VIEW_KEY = 'ride-coach:view';

/**
 * `short` and `where` name a waiting experiment on its tile and in the list:
 * what it is, and the spot on the ride screens it shows in.
 */
export const EXPERIMENTS = [
  { id: 'wind', name: 'Headwind cost', purpose: 'How much speed and power the wind takes. Outdoors it needs a wheel sensor; in Simulate it pretends an 8 mph headwind.', exit: 'a wheel sensor rides outdoors.' },
  { id: 'partner', name: 'Group ride (pretend partner)', short: 'Pretend partner', where: 'in Riders', purpose: 'A pretend rider, Alex, joins your ride: both of you show in Riders, a view of its own while you ride together. Stands in when no friend\'s phone is linked.', exit: 'a peer watching a demo reads both riders at a glance.' },
  { id: 'stroke', name: 'Pedal stroke', purpose: 'Where in each pedal stroke you push hardest, in degrees past the top. The green arc is where most riders peak, about 80 to 120 degrees. Shows only with pedals that send stroke angles, or in Simulate.', exit: 'pedals that send stroke angles ride.' },
  { id: 'ghost', name: 'Ghost of your last interval', purpose: 'From interval 2 on, the last interval\'s power runs as a faint dashed line behind yours in the trace, so you can pace against yourself. A ghost rider that needs no ride history.', exit: 'riders pace against it, not mistake it for a second rider.' },
  { id: 'drift', name: 'Heart-rate creep tip', purpose: 'On a ride with no plan, after 20 minutes: when heart rate climbs 5% or more for the same power, say so with a tip. Coaching research (TrainingPeaks decoupling) compares the two halves of a long steady ride after it ends, so this live tip stays here.', exit: 'a live tip beats the after-ride compare.' },
  { id: 'lanes', name: '90-second lanes in Focus', purpose: 'Puts the previous Focus back: power, heart rate and cadence as lines over the last 90 seconds with targets coming up, in place of the zone bars. The lanes now lead the Workout view; this compares the two from the saddle.', exit: 'riders pick lanes over zone bars in Focus.' },
  { id: 'facts', name: 'Learn the zones as you ride', purpose: 'On an easy stretch the coach says one short fact about a zone, from Coggan\'s power levels: in a workout, the zone of the next interval during the warm-up or rest before it; on a free ride, a zone you\'ve held for two minutes. Each zone once a ride.', exit: 'riders recall a fact after the ride, and talk time stays low.' },
  { id: 'records', name: 'Call out new bests', short: 'New bests', where: 'spoken by the coach', purpose: 'When the last 1, 3, 10, 20 or 60 minutes beat your best for that length, the coach says so: "New 3-minute best: 265 watts, up from 251." The same records as the power curve after the ride. Efforts of a minute or more only, so it never cheers a short all-out burst. Each length once a ride. In Simulate it races pretend bests.', exit: 'a real ride shows callouts land on real efforts, not noise.' },
  { id: 'pivots', name: 'Mid-interval choices', short: 'Quick choices', where: 'above Pause, when one comes up', purpose: 'Offers a choice at key moments: add a minute when strong, rest now when the reserve runs low, rest longer when heart rate stays high. Answer with your legs or a tap. Our own rules, not yet backed by a source.', exit: 'each choice has a published source and riders take it.' },
  { id: 'carry', name: 'Carry difficulty to next ride', short: 'Carry difficulty', where: 'on the workout, before you ride', purpose: 'Starts a workout at the level your last ride of it ended on (85 to 115%). Training apps that adapt ask you to accept the change after the ride; this one does not ask yet.', exit: 'riders accept the change before it applies, and a source backs the range.' },
  { id: 'link', name: 'Group ride with a friend', short: 'Friend\'s phone', where: 'in Riders, once linked', purpose: "Link two phones on the same Wi-Fi by scanning each other's codes: no accounts, no servers. You both show in Riders, a view of its own while you are linked. Link before you ride, under Ride with a friend.", exit: 'two real phones finish a ride linked.' },
  { id: 'trial', name: 'Power trial', short: 'Power trial', where: 'its own screen, one swipe after Power', purpose: 'Another way to see power: a ring for how long you could hold it, and your zones as a staircase. One swipe after Power.', exit: 'riders pick it over Power for a whole ride.' },
];

/**
 * The lab exists to find the pieces to adopt and the pieces to drop (Eric,
 * Dec 20), so every experiment leaves by one of two doors, each verdict
 * dated with its evidence in docs/adr/0027-lab-exits.md:
 *   GRADUATED  earned a place: always on, switch gone
 *   RETIRED    dropped: always off, switch gone, code kept until a cleanup
 * Every experiment still in the lab names its `exit`: what would graduate it.
 */
export const GRADUATED = new Set(['ghost', 'facts']);
export const RETIRED = new Set(['wind', 'stroke', 'drift', 'lanes']);

const ORDER = ['pivots', 'records', 'trial', 'partner', 'link', 'carry'];
const place = (e) => (ORDER.includes(e.id) ? ORDER.indexOf(e.id) : ORDER.length);
/** The experiments still waiting for a verdict, in the order the Lab shows them: this screen's first, a new one last. */
export const WAITING = EXPERIMENTS.filter((e) => !GRADUATED.has(e.id) && !RETIRED.has(e.id)).sort((a, b) => place(a) - place(b));

const waits = (id) => WAITING.some((e) => e.id === id);

/**
 * The saved picks and the switch over them. A phone from before the Lab was a
 * mode keeps what it had: anything switched on turns the mode on, and a ride
 * page left on the Power trial keeps that trial.
 * @param {Storage} [storage]
 * @returns {{on: boolean, picks: Record<string, boolean>}}
 */
export function labState(storage = globalThis.localStorage) {
  let saved = {};
  try { saved = JSON.parse(storage?.getItem(KEY) ?? '{}') ?? {}; } catch { saved = {}; }
  const picks = Object.fromEntries(WAITING.map((e) => [e.id, saved[e.id] === true]));
  const mode = storage?.getItem(MODE_KEY) ?? null;
  if (mode === null && storage?.getItem(VIEW_KEY) === 'power') picks.trial = true;
  return { on: mode === null ? Object.values(picks).some(Boolean) : mode === 'on', picks };
}

/** Keep the picks and the switch on this phone. @param {{on: boolean, picks: Record<string, boolean>}} state @param {Storage} [storage] */
export function saveLab(state, storage = globalThis.localStorage) {
  storage?.setItem(KEY, JSON.stringify(state.picks));
  storage?.setItem(MODE_KEY, state.on ? 'on' : 'off');
}

/**
 * The state after a tap on one experiment. With the Lab off every switch
 * reads off, so a tap means "show me this one": the Lab comes on with that
 * one alone, and no earlier pick comes back unasked.
 * @param {{on: boolean, picks: Record<string, boolean>}} state @param {string} id
 */
export function tapped(state, id) {
  if (!waits(id)) return state;
  return { on: true, picks: state.on ? { ...state.picks, [id]: !state.picks[id] } : { ...Object.fromEntries(WAITING.map((e) => [e.id, false])), [id]: true } };
}

/**
 * What runs, by experiment: a graduated one always, a retired one never, and
 * the rest only when picked and the Lab is on.
 * @param {Storage} [storage] @returns {Record<string, boolean>}
 */
export function loadLab(storage = globalThis.localStorage) {
  return running(labState(storage));
}

/** @param {{on: boolean, picks: Record<string, boolean>}} state @returns {Record<string, boolean>} */
export const running = (state) => Object.fromEntries(EXPERIMENTS.map((e) => [e.id, GRADUATED.has(e.id) || (state.on && state.picks[e.id] === true)]));
