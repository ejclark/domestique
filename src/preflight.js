/**
 * Preflight: the start screen's checklist. Each sensor gets one line that
 * goes green only once real numbers arrive, so a strap that's paired but
 * not worn (or left on the dresser) shows up before the ride, while
 * there's still time to fix it. The Start button says what's missing.
 *
 * The pure parts (checkState, rowView, readiness) are tested in node;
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
  if (state === 'nobt') return { value: 'Unavailable', hint: 'Needs Chrome on Android', tone: 'idle' };
  if (state === 'live') return { value: value ?? 'Live', hint: device ?? 'Reading', tone: 'ok' };
  if (state === 'connecting') return { value: 'Connecting…', hint: device ?? 'Looking for it', tone: 'warn' };
  const [v, hint] = WORDS[kind][state];
  const tone = !need ? 'idle' : state === 'quiet' ? 'bad' : state === 'off' ? 'idle' : 'warn';
  return { value: v, hint, tone };
}

/**
 * Is the rider good to go? Required sensors must be live.
 * @param {Record<string, string>} states checkState per kind
 * @returns {{ready: boolean, missing: string[], start: string, summary: string}}
 */
export function readiness(states) {
  const need = Object.keys(CHECKS).filter((k) => CHECKS[k].need);
  const missing = need.filter((k) => states[k] !== 'live');
  const live = need.length - missing.length;
  if (!missing.length) return { ready: true, missing, start: 'Start ride', summary: 'All set. Ride.' };
  const start = missing.length === need.length ? 'Start without sensors' : `Start without ${CHECKS[missing[0]].noun}`;
  const quiet = missing.find((k) => states[k] === 'quiet');
  const summary = quiet ? `${CHECKS[quiet].name}: no numbers` : `${live} of ${need.length} ready`;
  return { ready: false, missing, start, summary };
}

/**
 * The numbers the coaching rests on, for the workout row.
 * @param {string|number|undefined} ftp
 * @param {string|number|undefined} maxHr
 */
export function baseText(ftp, maxHr) {
  const parts = [Number(ftp) > 0 && `FTP ${ftp} W`, Number(maxHr) > 0 && `max HR ${maxHr}`].filter(Boolean);
  // the load scale is said once here, not on every workout card
  return parts.length ? `${parts.join(' · ')}. Load 100 is an hour at FTP. Change in Settings` : 'Set FTP and max heart rate in Settings';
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
    const r = readiness(st);
    // Guide, don't list: only the next thing to fix shows its hint
    for (const kind of Object.keys(CHECKS)) $(`connect-${kind}`).dataset.next = String(kind === r.missing[0]);
    $('pf-base').textContent = baseText($('ftp')?.value, $('max-hr')?.value);
    document.body.dataset.ready = String(r.ready);
    $('pf-summary').textContent = r.summary;
    $('preflight').dataset.ready = String(r.ready);
    if (!isRiding()) {
      $('start').textContent = r.start;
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
