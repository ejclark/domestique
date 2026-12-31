/**
 * Preflight: the start screen's checklist. Each sensor gets one line that
 * goes green only once real numbers arrive, so a strap that's paired but
 * not worn (or left on the dresser) shows up before the ride, while
 * there's still time to fix it. The Start button says what's missing.
 *
 * The pure parts (checkState, rowView, readiness, ownNumbers, numbersLine,
 * guessNote, enoughToRide)
 * are tested in node;
 * setupPreflight wires them to the page.
 */

import { buzz } from './haptics.js';
import { setupIcons } from './icons.js';
import { phone } from './saved.js';
import { K } from './saved-keys.js';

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
 * @returns {'nobt'|'off'|'connecting'|'looking'|'waiting'|'quiet'|'live'}
 *   looking: known here but not answering yet, so it connects by itself once it's awake (sensors.js look)
 *   waiting: connected, numbers not here yet; quiet: connected but silent too long
 */
export function checkState({ status, lastAt = null, connectedAt = null, now, bluetooth = true }) {
  if (!bluetooth) return 'nobt';
  if (status === 'retrying') return 'looking';
  if (status === 'connecting' || status === 'dropped') return 'connecting';
  if (status !== 'connected') return 'off';
  if (lastAt !== null && now - lastAt <= STALE_MS) return 'live';
  return now - (connectedAt ?? now) < QUIET_MS ? 'waiting' : 'quiet';
}

/** Words for each sensor and state: [what it shows, what to do]. */
const WORDS = {
  hr: {
    off: ['Not connected', 'Strap on, pads wet, then tap'],
    looking: ['Looking…', 'Put it on and it connects by itself'],
    waiting: ['Listening…', 'Waiting for a heartbeat'],
    quiet: ['No heartbeat', 'Paired, but not reading. Wet the pads and snug the strap'],
  },
  power: {
    off: ['Not connected', 'Pedals, crank or trainer: spin it awake, then tap'],
    looking: ['Looking…', 'Spin the cranks and they connect by themselves'],
    waiting: ['Listening…', 'Spin the cranks to wake the pedals'],
    quiet: ['Asleep', 'Paired, but quiet. Spin the cranks'],
  },
  speed: {
    off: ['Optional', 'Indoors, speed is estimated from power'],
    looking: ['Looking…', 'Turn the wheel and it connects by itself'],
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
  if (state === 'nobt') return { value: 'Unavailable', hint: 'Needs Chrome on Android. The demo works on any phone', tone: 'idle' };
  if (state === 'live') return { value: value ?? 'Live', hint: device ?? 'Reading', tone: 'ok' };
  if (state === 'connecting') return { value: 'Connecting…', hint: device ?? 'Looking for it', tone: 'warn' };
  const [v, hint] = WORDS[kind][state];
  const tone = !need ? 'idle' : state === 'quiet' ? 'bad' : state === 'off' ? 'idle' : 'warn';
  return { value: v, hint, tone };
}

/** Why a needed sensor isn't reading, and the fix, for the Start button's second line. */
const FIX = {
  power: (st) => (st === 'looking' ? 'spin the cranks and the pedals connect by themselves'
    : st === 'quiet' ? 'Pedals asleep: spin the cranks to wake them'
    : st === 'nobt' ? 'this phone has no Bluetooth for the pedals'
      : 'Pedals not reading: spin the cranks, then tap Power pedals'),
  hr: (st) => (st === 'looking' ? 'put the strap on and it connects by itself'
    : st === 'quiet' ? 'Strap not reading: wet the pads and snug the strap'
    : st === 'nobt' ? 'this phone has no Bluetooth for the strap'
      : 'Strap not reading: wet the pads, then tap Heart rate strap'),
};

/**
 * Is the rider good to go? Required sensors must be live.
 * @param {Record<string, string>} states checkState per kind
 * @param {{known?: boolean}} [o] known: a sensor was paired on this phone before, so a demo is no answer to a quiet start
 * @returns {{ready: boolean, missing: string[], start: string, summary: string, idle?: boolean}}
 *   idle: no sensor is on or on its way, so the summary offers the demo
 *   start: the button's label, then after " · " what that ride gives, if it needs saying
 */
export function readiness(states, { known = false } = {}) {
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
  // What the ride coaches by is no longer said here: it sits on its own line by the sensors (coachNote, F-48
  // reopened: on the button's second line it didn't help, ease 3.0), so the button keeps the fix alone.
  // F-61: a rider with only a strap (the pedals not connected at all) got a pedal fix on the button, and an older
  // rider couldn't tell it was the way to ride: the button says what the ride uses. Pedals that are paired but
  // asleep or reconnecting keep the fix, since that rider does have pedals (tuned start-02).
  const other = need.find((k) => !missing.includes(k));
  const start = missing.length === need.length ? 'Start without sensors \u00b7 clock and voice cues only, not saved'
    : states[missing[0]] === 'off' && other ? `Start with ${CHECKS[other].noun} only`
      : `Start without ${CHECKS[missing[0]].noun} \u00b7 ${FIX[missing[0]](states[missing[0]])}`;
  const quiet = missing.find((k) => states[k] === 'quiet');
  // Nothing on and nothing coming: a rider with no sensors to hand needs the
  // way to see a ride at all, not a count (first-run walkthrough, Dec 19):
  // the summary links to the Demo page (paint).
  const idle = Object.keys(CHECKS).every((k) => states[k] === 'off' || states[k] === 'nobt' || states[k] === undefined);
  // F-71 (picture riders): with only a strap, "1 of 2 ready" in the caution colour made riders second-guess a
  // ride they could start, so it says what the button says; pedals paired but asleep still flag
  const summary = quiet ? `${CHECKS[quiet].name}: no numbers` : idle && !known ? 'No sensors? See a demo'
    : states[missing[0]] === 'off' && other ? `Ready with ${CHECKS[other].noun} only` : `${live} of ${need.length} ready`;
  return { ready: false, missing, start, summary, idle: idle && !known };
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

/** The sensor each coaching mode reads, and what the other one adds, in a rider's words. */
const GEAR = { hr: { mine: 'strap is', other: 'pedals', lost: 'no watts show' }, power: { mine: 'pedals are', other: 'strap', lost: 'no heart rate shows' } };

/**
 * The line under the Preflight head when the coached sensor reads and another
 * one needed doesn't (a strap-only rider, F-48 reopened: "what will this ride
 * coach me by?" stayed at ease 3.0 with the answer on the Start button's
 * second line). It says the sensor in hand is enough, what the ride coaches
 * by (the band on a steady ride, coachByLine), and what the missing one
 * would add. '' in every other case: all set needs no line, and a missing
 * coached sensor has its own fix on the row and the button.
 * @param {Record<string, string>} states checkState per kind
 * @param {{mode?: 'hr'|'power', low?: number|string, high?: number|string, planned?: boolean}} o
 */
export function coachNote(states, o = {}) {
  const g = GEAR[o.mode];
  const by = coachByLine(o);
  const need = Object.keys(CHECKS).filter((k) => CHECKS[k].need);
  if (!g || states[o.mode] !== 'live' || need.every((k) => states[k] === 'live')) return '';
  const what = by.replace(/^Coaches by /, '').replace(/:.*/, ''); // the band sits on the workout's target line
  return `Your ${g.mine} enough: this ride coaches by ${what}. Without the ${g.other}, ${g.lost}.`;
}

/**
 * Is what's in hand enough to ride? The coached sensor reads and another one
 * needed doesn't (a strap-only rider coached by heart rate): coachNote says
 * so by the sensors, and the Ride path then puts Start right under them,
 * before the workout list (F-61: Start sat below the cards and definitions).
 * @param {Record<string, string>} states checkState per kind
 * @param {'hr'|'power'} mode what the ride coaches by
 */
export function enoughToRide(states, mode) {
  const need = Object.keys(CHECKS).filter((k) => CHECKS[k].need);
  return states[mode] === 'live' && CHECKS[mode]?.need === true && need.some((k) => states[k] !== 'live');
}

/** Where start-steps.js keeps the picked workout (its PLAN_KEY); 'steady' or none is a ride with no plan. */
export const PICKED_PLAN_KEY = K.plan;

/** Where coach-ui.js keeps the rider's settings, and its starting guesses. */
const COACH_KEY = K.coach;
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
 * The preflight's one line about the rider's numbers: only which of them are still our starting guesses, and '' once
 * they are the rider's own (Eric, Dec 22: a number is "just config ... versus the pre-flight hardware checks"). The
 * how-to (what FTP is, how to get one) is numbersLine's job, under the workout list; the button beside it opens Settings.
 * @param {{ftp: number|string, maxHr: number|string, own: {power: boolean, hr: boolean}}} n
 * @param {{hrOnly?: boolean}} [o] hrOnly: what's in hand is enough and the ride coaches by heart rate, so it never
 *   uses FTP (P-347: picture riders read FTP there as power talk that wasn't for them)
 * @returns {string}
 */
export function guessNote({ ftp, maxHr, own }, { hrOnly = false } = {}) {
  const guessed = [!own.power && !hrOnly && `FTP ${ftp} W`, !own.hr && `max heart rate ${maxHr}`].filter(Boolean);
  if (!guessed.length) return '';
  const said = guessed.join(' and ');
  return `${said[0].toUpperCase()}${said.slice(1)} ${guessed.length > 1 ? 'are guesses' : 'is a guess'}`;
}

/** A sensor's state as the hardware icon shows it (gear.js, the same row a ride shows): on, off, or lost. @param {string} state checkState */
export const gearOf = (state) => (state === 'live' ? 'on' : state === 'quiet' ? 'lost' : 'off');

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
  setupIcons(); // the hardware icons are drawn as masks (gear.css)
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
      row.querySelector('.gear').dataset.state = gearOf(st[kind]);
      $(`pf-hint-${kind}`).textContent = view.hint;
      if (st[kind] === 'quiet' && last[kind] !== 'quiet' && CHECKS[kind].need) buzz('alert');
    }
    last = st;
    const mode = $('coach-mode')?.value === 'power' ? 'power' : 'hr';
    const pick = phone.getItem(PICKED_PLAN_KEY);
    const r = readiness(st, { known: Object.keys(CHECKS).some((k) => phone.getItem(K.device + k)) });
    // what the ride coaches by, on its own line by the sensors (F-48)
    const note = coachNote(st, { mode, low: $('band-low')?.value, high: $('band-high')?.value, planned: Boolean(pick) && pick !== 'steady' });
    const pfCoach = $('pf-coach');
    if (pfCoach) {
      pfCoach.textContent = document.body.dataset.sim === 'true' ? '' : note;
      pfCoach.hidden = !pfCoach.textContent;
    }
    // enough to ride (F-61): what's in hand is enough, so no missing sensor is "the next thing to fix" and Start
    // takes the go look, not the caution one
    const enough = document.body.dataset.sim !== 'true' && enoughToRide(st, mode);
    // Guide, don't list: only the next thing to fix shows its hint
    for (const kind of Object.keys(CHECKS)) $(`connect-${kind}`).dataset.next = String(!enough && kind === r.missing[0]);
    const numbers = { ftp: $('ftp')?.value, maxHr: $('max-hr')?.value, own: ownNumbers(phone) };
    if ($('pf-base')) $('pf-base').textContent = numbersLine(numbers);
    if ($('pf-guess')) {
      $('pf-guess').textContent = guessNote(numbers, { hrOnly: enough && mode === 'hr' });
      $('pf-guess-row').hidden = !$('pf-guess').textContent;
      $('pf-numbers').textContent = / are /.test($('pf-guess').textContent) ? 'Set them' : 'Set it';
    }
    document.body.dataset.ready = String(r.ready);
    const sum = $('pf-summary');
    if (sum.textContent !== r.summary) {
      sum.textContent = r.summary;
      if (r.idle) sum.innerHTML = `<a href="#demo">${r.summary}</a>`;
    }
    $('preflight').dataset.ready = String(r.ready);
    $('preflight').dataset.idle = String(Boolean(r.idle));
    $('preflight').dataset.enough = String(enough);
    if (!isRiding()) {
      const [label, note] = r.start.split(' \u00b7 ');
      $('start').textContent = label;
      if (note) {
        const small = document.createElement('small');
        small.textContent = note;
        $('start').append(small);
      }
      $('start').dataset.ready = r.ready ? 'true' : enough ? 'enough' : 'false';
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
