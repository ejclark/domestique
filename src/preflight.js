/**
 * Preflight: the start screen's checklist. Each sensor gets one line that
 * goes green only once real numbers arrive, so a strap that's paired but
 * not worn (or left on the dresser) shows up before the ride, while
 * there's still time to fix it. The Start button says what's missing.
 *
 * The pure parts (checkState, rowView, readiness, ownNumbers, numbersLine,
 * guessNote)
 * are tested in node;
 * setupPreflight wires them to the page.
 */

import { buzz } from './haptics.js';

/** A reading older than this no longer counts as live. */
export const STALE_MS = 5000;
/** How long a fresh connection may stay silent before we say so. */
export const QUIET_MS = 6000;

/** The three checks, in the order they show. `need` ones gate "Start ride". */
export const CHECKS = {
  hr: { name: 'Heart rate strap', noun: 'heart rate', need: true },
  power: { name: 'Power pedals', noun: 'power', need: true },
  speed: { name: 'Speed sensor', noun: 'speed', need: false },
};

/**
 * Where one sensor stands.
 * @param {{status?: string, lastAt?: number|null, connectedAt?: number|null, now: number, bluetooth?: boolean}} s
 * @returns {'nobt'|'off'|'connecting'|'waiting'|'quiet'|'live'}
 *   waiting: connected, numbers not here yet; quiet: connected but silent too long
 */
export function checkState({ status, lastAt = null, connectedAt = null, now, bluetooth = true }) {
  if (!bluetooth) return 'nobt';
  if (status === 'connecting' || status === 'dropped' || status === 'retrying') return 'connecting';
  if (status !== 'connected') return 'off';
  if (lastAt !== null && now - lastAt <= STALE_MS) return 'live';
  return now - (connectedAt ?? now) < QUIET_MS ? 'waiting' : 'quiet';
}

/** Words for each sensor and state: [what it shows, what to do]. */
const WORDS = {
  hr: {
    off: ['Not connected', 'Strap on, pads wet, then tap to connect'],
    waiting: ['Listening…', 'Waiting for a heartbeat'],
    quiet: ['No heartbeat', 'Paired, but not reading. Wet the pads and snug the strap'],
  },
  power: {
    off: ['Not connected', 'Spin the cranks to wake the pedals, then tap'],
    waiting: ['Listening…', 'Spin the cranks to wake the pedals'],
    quiet: ['Asleep', 'Paired, but quiet. Spin the cranks'],
  },
  speed: {
    off: ['Optional', 'Indoors, speed is estimated from power'],
    waiting: ['Listening…', 'Turn the wheel'],
    quiet: ['Not turning', 'Fine indoors. Speed comes from power'],
  },
};

/**
 * Text and tone for one row.
 * @param {'hr'|'power'|'speed'} kind
 * @param {ReturnType<typeof checkState>} state
 * @param {{value?: string|null, device?: string|null}} [extra] the live reading, the device's name
 * @returns {{value: string, hint: string, tone: 'ok'|'warn'|'idle'|'bad'}}
 */
export function rowView(kind, state, { value = null, device = null } = {}) {
  const need = CHECKS[kind].need;
  if (state === 'nobt') return { value: 'Unavailable', hint: 'Needs Chrome on Android. Show me a ride works on any phone', tone: 'idle' };
  if (state === 'live') return { value: value ?? 'Live', hint: device ?? 'Reading', tone: 'ok' };
  if (state === 'connecting') return { value: 'Connecting…', hint: device ?? 'Looking for it', tone: 'warn' };
  const [v, hint] = WORDS[kind][state];
  const tone = !need ? 'idle' : state === 'quiet' ? 'bad' : state === 'off' ? 'idle' : 'warn';
  return { value: v, hint, tone };
}

/** Why a needed sensor isn't reading, and the fix, for the Start button's second line. */
const FIX = {
  power: (st) => (st === 'quiet' ? 'Pedals asleep: spin the cranks to wake them'
    : st === 'nobt' ? 'this phone has no Bluetooth for the pedals'
      : 'Pedals not reading: spin the cranks, then tap Power pedals'),
  hr: (st) => (st === 'quiet' ? 'Strap not reading: wet the pads and snug the strap'
    : st === 'nobt' ? 'this phone has no Bluetooth for the strap'
      : 'Strap not reading: wet the pads, then tap Heart rate strap'),
};

/**
 * Is the rider good to go? Required sensors must be live.
 * @param {Record<string, string>} states checkState per kind
 * @returns {{ready: boolean, missing: string[], start: string, summary: string, idle?: boolean}}
 *   idle: no sensor is on or on its way, so the summary offers Show me a ride
 *   start: the button's label, then after " · " what that ride gives, if it needs saying
 */
export function readiness(states, { coachBy = '', mode = 'hr' } = {}) {
  const need = Object.keys(CHECKS).filter((k) => CHECKS[k].need);
  const missing = need.filter((k) => states[k] !== 'live');
  const live = need.length - missing.length;
  if (!missing.length) return { ready: true, missing, start: 'Start ride', summary: 'All set. Ride.' };
  // With nothing to read, the ride is a clock and the workout's voice cues,
  // and with no readings it never counts as moving, so history keeps none
  // (history.js shouldKeep). Said on the button, after " · ", so a new rider
  // knows what the tap gives (task start-01).
  // One missing: the button says why and the fix, on its second line (F-41:
  // "Start without power" alone left a new rider guessing). Once the readings
  // arrive the next paint turns it into plain "Start ride".
  // The coached sensor reading and the other one missing (a strap-only rider): what the ride will coach by
  // leads the note, then the fix (F-48: "Start without power" told a strap-only rider what was missing, not
  // what the ride would go by). One line on the button, so it sits where the tap is.
  const by = coachBy && states[mode] === 'live' ? `${coachBy}. ` : '';
  const start = missing.length === need.length ? 'Start without sensors \u00b7 clock and voice cues only, not saved' : `Start without ${CHECKS[missing[0]].noun} \u00b7 ${by}${FIX[missing[0]](states[missing[0]])}`;
  const quiet = missing.find((k) => states[k] === 'quiet');
  // Nothing on and nothing coming: a rider with no sensors to hand needs the
  // way to see a ride at all, not a count (first-run walkthrough, Dec 19).
  // No "above": a returning rider's screen puts Show me below Start.
  const idle = Object.keys(CHECKS).every((k) => states[k] === 'off' || states[k] === 'nobt' || states[k] === undefined);
  const summary = quiet ? `${CHECKS[quiet].name}: no numbers` : idle ? 'No sensors? Show me a ride works without them' : `${live} of ${need.length} ready`;
  return { ready: false, missing, start, summary, idle };
}

/**
 * What a ride will coach by, for the Start button: "Coaches by heart rate:
 * 145–160 bpm" on a steady ride (the band it holds), "Coaches by heart rate"
 * on a workout, whose steps carry their own bands. '' without a mode.
 * @param {{mode?: 'hr'|'power', low?: number|string, high?: number|string, planned?: boolean}} o
 */
export function coachByLine({ mode, low, high, planned = false } = {}) {
  if (mode !== 'hr' && mode !== 'power') return '';
  const what = mode === 'hr' ? 'heart rate' : 'power';
  const lo = Number(low);
  const hi = Number(high);
  const band = !planned && lo > 0 && hi > lo ? `: ${lo}\u2013${hi} ${mode === 'hr' ? 'bpm' : 'W'}` : '';
  return `Coaches by ${what}${band}`;
}

/** Where start-steps.js keeps the picked workout (its PLAN_KEY); 'steady' or none is a ride with no plan. */
export const PICKED_PLAN_KEY = 'ride-coach:plan';

/** Where coach-ui.js keeps the rider's settings, and its starting guesses. */
const COACH_KEY = 'ride-coach:coach';
const GUESS = { power: 200, hr: 190 }; // coach-ui.js DEFAULT_ANCHORS

/**
 * Has the rider set FTP and max heart rate themselves, or are they still the
 * app's starting guesses? Set means stamped when changed (baseline.js), or
 * saved at a value other than the guess (riders from before the stamp).
 * @param {{getItem: (k: string) => string|null}} storage
 * @returns {{power: boolean, hr: boolean}}
 */
export function ownNumbers(storage) {
  let saved = {};
  try {
    saved = JSON.parse(storage.getItem(COACH_KEY)) ?? {};
  } catch {
    /* bad JSON: nothing set */
  }
  const own = (k) => Boolean(saved.anchorsAt?.[k]) || (Number(saved.anchors?.[k]) > 0 && Number(saved.anchors[k]) !== GUESS[k]);
  return { power: own('power'), hr: own('hr') };
}

/**
 * The numbers the coaching rests on, in the fold under the workout cards
 * (guessNote is the short line beside Start). A new rider
 * meets FTP here first, so it says what FTP is, whether 200 W is theirs or
 * our guess, and how to get a real one (sources.js 'ftp-estimate'). The load
 * scale is said once here, not on every card (sources.js 'training-load').
 * @param {{ftp: number|string, maxHr: number|string, own: {power: boolean, hr: boolean}}} n
 * @returns {string}
 */
export function numbersLine({ ftp, maxHr, own }) {
  const load = 'Load 100 is an hour at FTP.';
  if (own.power && own.hr) return `Your numbers: FTP ${ftp} W, max heart rate ${maxHr}. ${load}`;
  const tag = (mine) => (mine ? '' : ' (a starting guess)');
  const head = !own.power && !own.hr
    ? `Starting guesses: FTP ${ftp} W, max heart rate ${maxHr}.`
    : `FTP ${ftp} W${tag(own.power)}, max heart rate ${maxHr}${tag(own.hr)}.`;
  const ftpHow = own.power ? '' : ' FTP is the power you can hold for about an hour, and workout targets are a share of it. Don\'t know yours? Keep the guess for now (targets may feel off), set it from your Garmin or intervals.icu rides, or use 95% of your best hard 20 minutes.';
  const hrHow = own.hr ? '' : ' Heart-rate zones come from max heart rate.';
  return `${head}${ftpHow}${hrHow} ${load}`;
}

/**
 * The short line beside Start (F-25): which of the numbers the coaching rests
 * on are still our starting guesses. The how-to (what FTP is, how to get one)
 * is numbersLine's job, in the fold under the workout cards; the button next
 * to this line opens Settings at FTP.
 * @param {{ftp: number|string, maxHr: number|string, own: {power: boolean, hr: boolean}}} n
 * @returns {string}
 */
export function guessNote({ ftp, maxHr, own }) {
  if (own.power && own.hr) return `Your numbers: FTP ${ftp} W, max heart rate ${maxHr}.`;
  if (!own.power && !own.hr) return `FTP ${ftp} W and max heart rate ${maxHr} are starting guesses, so targets may feel off.`;
  return own.power ? `Max heart rate ${maxHr} is a starting guess; FTP ${ftp} W is yours.` : `FTP ${ftp} W is a starting guess, so targets may feel off.`;
}

const $ = (id) => document.getElementById(id);

/**
 * Wire the preflight list to the page. Rows repaint twice a second while
 * not riding.
 * @param {{isRiding: () => boolean, onReady?: () => void}} hooks
 *   onReady fires once each time every required sensor turns live
 * @returns {{status: Function, seen: Function, missing: () => string[]}}
 */
export function setupPreflight({ isRiding, onReady = () => {} }) {
  const s = Object.fromEntries(Object.keys(CHECKS).map((k) => [k, { status: 'off', lastAt: null, connectedAt: null, value: null, device: null }]));
  const bluetooth = Boolean(globalThis.navigator?.bluetooth);
  let wasReady = false;
  let last = {};

  const states = (now) =>
    Object.fromEntries(Object.entries(s).map(([k, v]) => [k, checkState({ ...v, now, bluetooth })]));

  function paint() {
    const now = Date.now();
    const st = states(now);
    for (const kind of Object.keys(CHECKS)) {
      const row = $(`connect-${kind}`);
      if (!row) continue;
      const view = rowView(kind, st[kind], s[kind]);
      row.dataset.check = st[kind];
      row.dataset.tone = view.tone;
      row.querySelector('.state').textContent = view.value;
      $(`pf-hint-${kind}`).textContent = view.hint;
      if (st[kind] === 'quiet' && last[kind] !== 'quiet' && CHECKS[kind].need) buzz('alert');
    }
    last = st;
    const mode = $('coach-mode')?.value === 'power' ? 'power' : 'hr';
    const pick = localStorage.getItem(PICKED_PLAN_KEY);
    const coachBy = coachByLine({ mode, low: $('band-low')?.value, high: $('band-high')?.value, planned: Boolean(pick) && pick !== 'steady' });
    const r = readiness(st, { coachBy, mode });
    // Guide, don't list: only the next thing to fix shows its hint
    for (const kind of Object.keys(CHECKS)) $(`connect-${kind}`).dataset.next = String(kind === r.missing[0]);
    const numbers = { ftp: $('ftp')?.value, maxHr: $('max-hr')?.value, own: ownNumbers(localStorage) };
    if ($('pf-base')) $('pf-base').textContent = numbersLine(numbers);
    if ($('pf-guess')) $('pf-guess').textContent = guessNote(numbers);
    document.body.dataset.ready = String(r.ready);
    $('pf-summary').textContent = document.body.dataset.sim === 'true' ? 'Simulated: played for you' : r.summary;
    $('preflight').dataset.ready = String(r.ready);
    $('preflight').dataset.idle = String(Boolean(r.idle));
    if (!isRiding()) {
      const [label, note] = r.start.split(' \u00b7 ');
      $('start').textContent = label;
      if (note) {
        const small = document.createElement('small');
        small.textContent = note;
        $('start').append(small);
      }
      $('start').dataset.ready = String(r.ready);
    }
    if (r.ready && !wasReady) onReady();
    wasReady = r.ready;
  }

  setInterval(() => !isRiding() && paint(), 500);
  paint();

  return {
    /** A sensor's connection changed. */
    status(kind, status, detail = {}) {
      s[kind].status = status;
      if (detail.name) s[kind].device = detail.name;
      if (status === 'connected') s[kind].connectedAt = Date.now();
      if (status !== 'connected') s[kind].lastAt = null;
      paint();
    },
    /**
     * A real reading arrived. Zero heart rate means the strap isn't on skin.
     * @param {'hr'|'power'|'speed'} kind
     * @param {string|null} value text to show, or null to ignore this reading
     */
    seen(kind, value) {
      if (value === null) return;
      s[kind].lastAt = Date.now();
      s[kind].value = value;
    },
    /** Is this sensor sending real numbers right now? */
    live: (kind) => checkState({ ...s[kind], now: Date.now(), bluetooth }) === 'live',
    /** Required sensors that aren't live right now. */
    missing: () => readiness(states(Date.now())).missing,
  };
}
