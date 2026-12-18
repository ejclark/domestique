/**
 * Replay a ride through the coach, the way the phone would ride it, and
 * score what the coach said.
 *
 * It wires the app's own Coach, Director (the voice's traffic control) and
 * Workout together on a virtual clock and feeds them one reading a second,
 * from a simulated rider (riders.mjs) or a saved ride log. Everything the
 * coach tried to say is kept, spoken or dropped, with the second it came.
 * Then it adds up what a rider would feel: how often it talked, how busy
 * the busiest minute was, how often a nudge got them back in the band, and
 * the longest stretch out of the band with nothing said.
 *
 * Change a coach setting (opts) and run again to see the difference before
 * anyone rides it. Pivots that hang on the reserve tank don't fire here,
 * since the tank lives in the on-screen panel.
 */
import { installFakeDom, memoryStorage } from './fake-dom.mjs';
import { Rider, askedWatts, logReadings } from './riders.mjs';
import { Coach, DEFAULT_BAND } from '../../src/coach.js';
import { Director, speechMs } from '../../src/director.js';
import { Workout } from '../../src/workout.js';
import { PLANS } from '../../src/plan.js';
import { statusCue } from '../../src/cue.js';

const START = Date.UTC(2026, 0, 1, 12);

/**
 * @typedef {object} ReplayOptions
 * @property {string} [persona] simulated rider, from PERSONAS
 * @property {{samples: object[]}} [log] a saved ride log instead of a rider
 * @property {keyof PLANS} [plan] workout: steady, vo2 or threshold
 * @property {'hr'|'power'} [mode] what the coach steers by
 * @property {object} [opts] coach settings to try (coach.js DEFAULTS)
 * @property {boolean} [quick] the 4-minute demo version of the plan
 * @property {number} [ftp] @property {number} [maxHr]
 * @property {number} [cueSec] status cue spacing on a steady ride, 0 for off
 * @property {number} [seconds] how long to ride; defaults to the plan plus a minute
 * @property {number} [seed]
 */

/**
 * Ride once and return what was said and how it scored.
 * @param {ReplayOptions} o
 * @returns {{lines: Array<{t: number, text: string, kind: string, spoken: boolean}>, chimes: Array<{t: number, kind: string}>, score: object}}
 */
export function replay(o = {}) {
  const { persona = 'steady', log, plan = 'vo2', mode = 'power', opts = {}, quick = false, ftp = 200, maxHr = 190, cueSec = 60, seed = 7 } = o;
  const restoreDom = installFakeDom();
  const realNow = Date.now;
  let vt = START;
  Date.now = () => vt;
  try {
    const lines = [];
    const chimes = [];
    const rider = log ? null : new Rider(persona, { seed });
    const readings = log ? logReadings(log) : null;
    const director = new Director({ speak() {}, chime: (kind) => chimes.push({ t: vt - START, kind }), now: () => vt });
    const say = (text, kind = 'info') => {
      if (!text) return false;
      const spoken = director.say(text, kind);
      lines.push({ t: vt - START, text, kind, spoken });
      if (spoken && rider) rider.hear(text);
      return spoken;
    };
    const coach = new Coach({ mode, opts });
    coach.bands = { ...DEFAULT_BAND };
    coach.anchors = { hr: maxHr, power: ftp };
    const workout = new Workout({ say: (t, k = 'step') => say(t, k), tone: (k) => director.tone(k), onBand() {}, storage: memoryStorage() });
    if (!workout.start(coach, vt, quick, plan)) say(`Coach is ready. ${mode === 'hr' ? 'Heart rate' : 'Power'} band ${coach.bandText()}.`, 'step');

    const total = readings ? readings.length : o.seconds ?? Math.round((workout.plan ? workout.plan.total() : 1140000) / 1000) + 60;
    const zones = [];
    for (let sec = 1; sec <= total; sec++) {
      vt += 1000;
      const live = readings ? readings[sec - 1] : rider.next(targetFor(workout, coach));
      const { phase, cue } = coach.update(vt, live);
      workout.tick({ now: vt, live, phase });
      if (cue) say(cue, 'nudge');
      const steady = !workout.plan || workout.plan.done;
      if (steady && cueSec && sec % cueSec === 0) say(`${statusCue(live)} ${coach.statusLine()}`.trim(), 'info');
      const z = phase === 'stopped' ? 'stopped' : coach.zoneOf(mode === 'hr' ? live.hr : live.watts);
      zones.push(z === 'below' && coach.ceilingOnly ? 'in' : z); // easier than a rest asks is fine
    }
    return { lines, chimes, score: score(lines, zones, total) };
  } finally {
    Date.now = realNow;
    restoreDom();
  }
}

/** What the simulated rider aims at: the workout's target, or the middle of the coach's band. */
function targetFor(workout, coach) {
  const t = workout.plan && !workout.plan.done ? workout.targetWatts() : null;
  if (t) return t;
  const mid = (coach.low + coach.high) / 2;
  return { watts: coach.mode === 'power' ? mid : Math.max(60, (mid - 95) / 0.42), kind: 'steady', ms: 0 };
}

/**
 * Add up the ride as the rider would feel it.
 * @param {Array<{t: number, text: string, kind: string, spoken: boolean}>} lines
 * @param {Array<string|null>} zones zone each second: in, below, above, stopped or null
 * @param {number} total seconds ridden
 */
export function score(lines, zones, total) {
  const spoken = lines.filter((l) => l.spoken);
  const byKind = {};
  for (const l of spoken) byKind[l.kind] = (byKind[l.kind] ?? 0) + 1;
  const moving = zones.filter((z) => z && z !== 'stopped');
  const inBand = moving.filter((z) => z === 'in').length;

  // a nudge worked if the rider was back in the band within 30 s
  const nudges = spoken.filter((l) => askedWatts(l.text) !== 0);
  const worked = nudges.filter((l) => zones.slice(l.t / 1000, l.t / 1000 + 30).includes('in')).length;

  // longest run out of the band with nothing spoken during it
  const saidAt = new Set(spoken.map((l) => Math.round(l.t / 1000)));
  let run = 0;
  let silentOut = 0;
  zones.forEach((z, i) => {
    run = (z === 'below' || z === 'above') && !saidAt.has(i + 1) ? run + 1 : 0;
    silentOut = Math.max(silentOut, run);
  });

  let busiest = 0;
  for (const l of spoken) busiest = Math.max(busiest, spoken.filter((m) => m.t >= l.t && m.t < l.t + 60000).length);

  const talkMs = spoken.reduce((a, l) => a + speechMs(l.text), 0);
  return {
    minutes: +(total / 60).toFixed(1),
    spoken: spoken.length,
    dropped: lines.length - spoken.length,
    perMin: +(spoken.length / (total / 60)).toFixed(2),
    byKind,
    busiestMinute: busiest,
    talkPct: +((talkMs / (total * 1000)) * 100).toFixed(1),
    inBandPct: moving.length ? Math.round((inBand / moving.length) * 100) : null,
    nudges: nudges.length,
    nudgesWorkedPct: nudges.length ? Math.round((worked / nudges.length) * 100) : null,
    silentOutSec: silentOut,
  };
}
