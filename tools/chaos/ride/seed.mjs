/**
 * A ride with trouble in it, from one number: the same seed always gives the same ride, so a break found at night can be
 * played again in the morning. Everything is made up; no real rider's numbers are in here.
 */

/** A small seeded random (mulberry32). @param {number} a @returns {() => number} 0 to 1 */
export function rng(a) {
  let s = a >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Every kind of trouble. odds: how often it is drawn against the others. likely: how often a real ride meets it, 3 most rides
 * or many, 2 now and then, 1 rare (a judgment, not a measurement). sec: how long it lasts. of: what it can hit or how.
 */
export const TROUBLE = {
  drop: { odds: 6, likely: 3, sec: [6, 90], of: ['hr', 'power', 'both'], says: 'a sensor drops off Bluetooth and comes back' },
  quiet: { odds: 4, likely: 2, sec: [6, 60], of: ['hr', 'power'], says: 'a sensor stays linked but sends nothing' },
  frozen: { odds: 2, likely: 2, sec: [20, 90], of: ['hr', 'power'], says: 'a sensor repeats its last number' },
  zeros: { odds: 3, likely: 2, sec: [6, 60], of: ['hr', 'power'], says: 'a sensor sends zeros: strap off the skin, a pedal asleep' },
  spikes: { odds: 2, likely: 1, sec: [2, 15], of: ['hr', 'power'], says: 'a sensor sends impossible numbers' },
  bursts: { odds: 3, likely: 2, sec: [20, 90], of: ['hr', 'power', 'both'], says: 'Bluetooth delivers late, in bunches' },
  slowlink: { odds: 2, likely: 2, sec: [30, 90], of: ['hr', 'power'], says: 'a sensor drops, and each try to connect hangs' },
  offline: { odds: 5, likely: 2, sec: [20, 150], of: [null], says: 'no internet' },
  claude: { odds: 6, likely: 2, sec: [20, 150], of: ['slow', 'hang', 'busy', 'limit', 'junk', 'empty', 'long'], says: 'the answer comes late, never, broken or endless' },
  mishear: { odds: 4, likely: 3, sec: [30, 150], of: [null], says: 'the microphone gets words wrong' },
  music: { odds: 4, likely: 3, sec: [30, 150], of: [null], says: 'a class or music talks on' },
  nomic: { odds: 4, likely: 2, sec: [15, 90], of: ['taken', 'deaf', 'nonet'], says: 'something else has the microphone, or it hears nothing' },
  voice: { odds: 5, likely: 2, sec: [10, 90], of: ['fails', 'drops', 'noend'], says: 'the phone\'s voice fails, says nothing, or never says it is done' },
  lock: { odds: 5, likely: 2, sec: [5, 240], of: ['asleep', 'awake'], says: 'the screen locks; the page sleeps or keeps running' },
  call: { odds: 4, likely: 2, sec: [15, 120], of: [null], says: 'a phone call: page hidden, microphone taken, voice cut' },
  reload: { odds: 4, likely: 2, sec: [2, 90], of: ['closed', 'killed', 'paused'], says: 'the page loads again mid-ride, or in a pause' },
  endload: { odds: 5, likely: 2, sec: [2, 90], of: ['paused', 'unsaved', 'saving'], says: 'the page loads again as the ride ends: before Finish, before Save, or right after it' },
  full: { odds: 3, likely: 1, sec: [60, 900], of: ['small', 'all'], says: 'the phone is out of storage' },
  clock: { odds: 2, likely: 1, sec: [0, 0], of: [-3600, -90, -20, 20, 90, 3600], says: 'the phone sets its clock' },
  pause: { odds: 6, likely: 3, sec: [5, 90], of: ['tap', 'long', 'double'], says: 'the rider pauses' },
  legs: { odds: 3, likely: 3, sec: [6, 40], of: [null], says: 'the rider stops pedaling without pausing' },
  replan: { odds: 2, likely: 1, sec: [0, 0], of: ['vo2', 'sweetspot', 'threshold', 'steady'], says: 'another workout is picked mid-ride' },
  effort: { odds: 2, likely: 2, sec: [0, 0], of: [1, -1], says: 'the rider makes the target harder or easier' },
  tab: { odds: 2, likely: 1, sec: [10, 60], of: ['look', 'discard', 'save'], says: 'the app is opened in a second tab' },
};

/** What the rider says, and what counts as an answer to it. A line Claude answers gets the stand-in's own words back. */
export const LINES = [
  { text: "how's my power", want: 'watts' },
  { text: "what's next", want: 'next|then|rest|interval|cool|finish|ride|last' },
  { text: 'how much time is left', want: 'left|second|minute|ride' },
  { text: "what's my heart rate", want: 'heart|beats' },
  { text: 'should I ease off a little now', want: 'ANSWER' },
  { text: 'coach how is my ride going so far', want: 'ANSWER' },
  { text: 'my legs feel really heavy today what should I do', want: 'ANSWER' },
  { text: 'lap', want: 'lap' },
];

const between = (r, [a, b]) => Math.round(a + r() * (b - a));
const pick = (r, list) => list[Math.floor(r() * list.length)];

/**
 * @param {number} seed @param {{clean?: boolean, only?: string[], most?: number}} [o] clean: no trouble at all; only: these kinds; most: how many at once
 * @returns {{seed: number, mode: 'power'|'hr', plan: string, sec: number, says: object[], trouble: {id: number, at: number, kind: string, of: *, sec: number}[]}}
 */
export function rideOf(seed, { clean = false, only = null, most = 5 } = {}) {
  const r = rng(seed * 7919 + 17);
  const mode = r() < 0.6 ? 'power' : 'hr';
  const plan = pick(r, ['threshold', 'threshold', 'vo2', 'anaerobic', 'sweetspot', 'steady']);
  const sec = between(r, [150, 420]);
  const says = [];
  for (let at = between(r, [35, 80]); at < sec - 40; at += between(r, [45, 110])) says.push({ at, ...pick(r, LINES) });
  const bag = Object.entries(TROUBLE).filter(([k]) => !only || only.includes(k)).flatMap(([k, t]) => Array(t.odds).fill(k));
  const trouble = [];
  const n = clean ? 0 : 1 + Math.floor(r() * most);
  for (let id = 0; id < n; id++) {
    const kind = pick(r, bag);
    const at = between(r, [8, sec - 15]);
    if (kind === 'endload' && trouble.some((t) => t.kind === kind)) continue; // a ride ends once
    trouble.push({ id, at: kind === 'endload' ? sec : at, kind, of: pick(r, TROUBLE[kind].of), sec: between(r, TROUBLE[kind].sec) });
  }
  trouble.sort((a, b) => a.at - b.at || a.id - b.id);
  return { seed, mode, plan, sec, says, trouble };
}

/** A ride's trouble in a few words. */
export const said = (ride) => ride.trouble.map((t) => `${t.at}s ${t.kind}${t.of === null ? '' : `:${t.of}`}${t.sec ? ` ${t.sec}s` : ''}`).join(', ') || 'no trouble';
