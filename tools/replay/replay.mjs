/**
 * Replay a ride through the coach, the way the phone would ride it, and
 * score what the coach said.
 *
 * It wires the app's own Coach, Director (the voice's traffic control) and
 * Workout together on a virtual clock and feeds them one reading a second,
 * from a simulated rider (riders.mjs) or a saved ride log. The zone clocks
 * and reserve tank tick too, so VO2 credit and tank pivots run as on the
 * phone. Everything the
 * coach tried to say is kept, spoken or dropped, with the second it came.
 * Then it adds up what a rider would feel: how often it talked, how busy
 * the busiest minute was, how often a nudge got them back in the band, and
 * the longest stretch out of the band with nothing said.
 *
 * Change a coach setting (opts) and run again to see the difference before
 * anyone rides it. Each spoken line keeps the screen it was heard against
 * (zone shown, band, hot rest), so a line that disagrees with the screen
 * counts as a contradiction.
 */
import { freeStartLine } from '../../src/bookends.js';
import { installFakeDom, memoryStorage } from './fake-dom.mjs';
import { Rider, askedWatts, logReadings, wattsAt } from './riders.mjs';
import { LTHR_OF_MAX } from '../../src/heart-model.js';
import { Coach, DEFAULT_BAND } from '../../src/coach.js';
import { Director, speechMs } from '../../src/director.js';
import { Workout } from '../../src/workout.js';
import { PLANS } from '../../src/plan.js';
import { minuteCue } from '../../src/cue.js';
import { shownZone } from '../../src/ride-state.js';
import { KINDS, AS_CHIME } from '../../src/director.js';
import { renderZones, resetZones } from '../../src/zone-panel.js';
import { watchItems, spotlightSpeech, speechMemory } from '../../src/spotlight.js';

const START = Date.UTC(2026, 0, 1, 12);

/**
 * @typedef {object} ReplayOptions
 * @property {string} [persona] simulated rider, from PERSONAS
 * @property {{samples: object[]}} [log] a saved ride log instead of a rider
 * @property {{next: Function, hear: Function}} [source] a scripted rider instead of a persona (show.js ShowRide)
 * @property {keyof PLANS} [plan] workout: steady, vo2 or threshold
 * @property {'hr'|'power'} [mode] what the coach steers by
 * @property {object} [opts] coach settings to try (coach.js DEFAULTS)
 * @property {boolean} [quick] the 4-minute demo version of the plan
 * @property {number} [ftp] @property {number} [maxHr]
 * @property {number|null} [lthr] threshold heart rate: the rider's heart is anchored to it, and the coach knows it
 *   (near max then sits past it, heart-guard.js); default LTHR_OF_MAX (src/heart-model.js) of max, null for a
 *   rider who never set one (the coach then has none; the rider's heart still uses the ratio)
 * @property {{driftPct?: number, hrShift?: number}} [heart] a rider whose heart runs hotter than their line (riders.mjs)
 * @property {number} [cueSec] status cue spacing on a steady ride; 0, off, as the app starts
 * @property {number} [seconds] how long to ride; defaults to the plan plus a minute
 * @property {number} [seed]
 */

/**
 * Ride once and return what was said and how it scored.
 * @param {ReplayOptions} o
 * @returns {{lines: Array<{t: number, text: string, kind: string, spoken: boolean}>, chimes: Array<{t: number, kind: string}>, score: object, ridden: object[]}}
 *   ridden: the reading of each second, for a group replay (group.mjs) to share between riders
 */
export function replay(o = {}) {
  const { persona = 'steady', log, plan = 'vo2', mode = 'power', opts = {}, quick = false, ftp = 200, maxHr = 190, heart = {}, cueSec = 0, seed = 7 } = o;
  const lthr = o.lthr === undefined ? Math.round(maxHr * LTHR_OF_MAX) : o.lthr;
  const restoreDom = installFakeDom();
  const realNow = Date.now;
  let vt = START;
  Date.now = () => vt;
  try {
    const lines = [];
    const chimes = [];
    const rider = log ? null : o.source ?? new Rider(persona, { seed, maxHr, ftp, lthr, ...heart });
    const readings = log ? logReadings(log) : null;
    const director = new Director({ speak() {}, chime: (kind) => chimes.push({ t: vt - START, kind }), now: () => vt });
    const say = (text, kind = 'info') => {
      if (!text) return false;
      const spoken = director.say(text, kind);
      const chime = AS_CHIME.some(([re]) => re.test(text.trim())); // played as a tone, not words
      lines.push({ t: vt - START, text, kind, spoken, ...(chime ? { chime } : {}) });
      if (spoken && rider) rider.hear(text);
      return spoken;
    };
    const coach = new Coach({ mode, opts });
    coach.bands = { ...DEFAULT_BAND };
    coach.anchors = { hr: maxHr, power: ftp, ...(lthr ? { lthr } : {}) };
    const workout = new Workout({ say: (t, k = 'step') => say(t, k), tone: (k) => director.tone(k), onBand() {}, storage: memoryStorage() });
    if (!workout.start(coach, vt, quick, plan)) say(freeStartLine(mode, coach.bandText()), 'step');

    const total = readings ? readings.length : o.seconds ?? Math.round((workout.plan ? workout.plan.total() : 1140000) / 1000) + 60;
    resetZones(); // VO2 time and the reserve tank, which the workout's lines and pivots read
    let movingMs = 0;
    const zones = [];
    const settled = []; // the same seconds judged as a rider could be (score's inBandSettledPct)
    let drawn = 0; // lines already given the screen they were heard against
    const ridden = [];
    const spot = speechMemory();
    for (let sec = 1; sec <= total; sec++) {
      vt += 1000;
      const live = readings ? readings[sec - 1] : rider.next(targetFor(workout, coach, rider));
      if (!live) break; // a scripted rider that has finished
      ridden.push(live);
      const { phase, cue } = coach.update(vt, live);
      if (phase !== 'stopped') movingMs += 1000;
      renderZones({ live, snap: { movingMs }, coach, now: vt });
      workout.tick({ now: vt, live, phase });
      if (cue) say(cue, 'nudge');
      // what the phone draws this second, as app.js builds it after the engines step
      const v = mode === 'hr' ? live.hr : live.watts;
      coach.settling = coach.isSettling(vt, phase === 'stopped' ? null : coach.zoneOf(v), v);
      // a rest ridden hot, or heart rate near max on a steady effort (heart-guard.js): the screen calls it out,
      // and near max it names the easy number to ride to (zone-bars.js, F-35), so an ease line to it agrees
      const easing = coach.hot?.kind === 'ease';
      const hot = document.body.dataset.hot === 'true' || easing;
      const screen = { zone: shownZone(phase, coach.settling, coach.zoneOf(v)), low: coach.low, high: coach.high, mode, hot, easeTo: easing ? coach.hot.to?.watts ?? null : null };
      for (; drawn < lines.length; drawn++) lines[drawn].screen = screen;
      // the spotlight speaks as the app's does (spotlight.js showSpotlight): heart rate near max, balance, cadence
      const step = workout.plan && !workout.plan.done ? workout.plan.current() : null;
      const items = watchItems({ live, snap: {}, mode, zone: screen.zone, phase, planned: Boolean(step), anchors: coach.anchors, step, held: coach.hot, effort: coach.effortNow, asked: coach.asked });
      spotlightSpeech(items, spot, vt, live, {}, say);
      const steady = !workout.plan || workout.plan.done;
      if (steady && cueSec && sec % cueSec === 0) { const line = minuteCue(live, coach); if (say(line, 'info')) coach.told(line); }
      const z = phase === 'stopped' ? 'stopped' : coach.zoneOf(mode === 'hr' ? live.hr : live.watts);
      // easier than a rest asks is fine, and so is under a power band with heart rate near max on a steady
      // effort: the coach said ease off (heart-guard.js)
      zones.push(z === 'below' && (coach.ceilingOnly || (mode === 'power' && coach.hot?.kind === 'ease')) ? 'in' : z);
      settled.push(settledZone(zones[zones.length - 1], mode, vt - (coach.bandAt ?? -Infinity), v === null || v === undefined ? null : coach.gapOf(z, v)));
      for (; drawn < lines.length; drawn++) lines[drawn].screen = screen; // a status line said after the draw
    }
    return { lines, chimes, score: score(lines, zones, total, settled), ridden };
  } finally {
    Date.now = realNow;
    restoreDom();
  }
}

/** Heart rate takes 90-120 s to answer an effort (TrainerRoad, Power vs Heart Rate). */
export const HR_LAG_MS = 120000;
/** Misses the coach calls too small for a word (coach.js minGap): 3 bpm, 8 W. */
const NEAR = { hr: 3, power: 8 };

/**
 * A second as a rider could be judged on it: by heart rate, the first 120 s
 * after the band moves don't count (heart rate can't be there yet), and a
 * miss the coach calls too small for a word counts as in.
 * @param {string|null} z the second's zone
 * @param {'hr'|'power'} mode
 * @param {number} sinceBand ms since the band last moved
 * @param {number|null} gap how far out, in units
 * @returns {string|null} null = not counted
 */
export function settledZone(z, mode, sinceBand, gap) {
  if (z !== 'below' && z !== 'above') return z;
  if (mode === 'hr' && sinceBand < HR_LAG_MS) return null;
  return gap !== null && gap < NEAR[mode] ? 'in' : z;
}

/**
 * What the simulated rider aims at: the middle of the band on the screen.
 * By power that's the workout's target watts. By heart rate a rider rides
 * to the heart-rate band, so the aim is the watts that settle at its middle
 * (riders.mjs heartAt, the rider's own line, before drift).
 */
function targetFor(workout, coach, rider) {
  const t = workout.plan && !workout.plan.done ? workout.targetWatts() : null;
  const mid = (coach.low + coach.high) / 2;
  const watts = coach.mode === 'power' ? mid : rider.wattsFor ? rider.wattsFor(mid) : Math.max(60, wattsAt(mid, { ftp: coach.anchors.power, lthr: coach.anchors.lthr ?? 173, restHr: 60 }));
  if (t) return coach.mode === 'power' ? t : { ...t, watts };
  return { watts, kind: 'steady', ms: 0 };
}

/**
 * Which way a spoken line asks the rider to go, and the band it names.
 * @param {string} text
 * @returns {{dir: 'up'|'down'|null, band: [number, number]|null, ceiling: number|null, unit: 'watts'|'beats'|null, ahead: boolean}}
 *   ahead: a heads-up about the next step ("in 10 seconds"), not about now
 */
export function readCue(text) {
  const ahead = /\bin \d+ seconds\b/.test(text);
  const nudge = /\b(Push|Ease) \d+ (watts|beats?)\b/.exec(text);
  const edge = /\bHeart rate (over|under) (\d+)\b/.exec(text);
  const dir = nudge ? (nudge[1] === 'Push' ? 'up' : 'down') : edge ? (edge[1] === 'under' ? 'up' : 'down') : /Ease right off/.test(text) ? 'down' : null;
  const b = /\b(\d+) to (\d+) (watts|beats)\b/.exec(text);
  const under = /\b(?:Ease|Stay|Keep) under (\d+) (watts|beats)\b|\bEase to about (\d+) (watts|beats)\b/.exec(text);
  const above = /\bPush above (\d+) (watts|beats)\b/.exec(text);
  const band = b ? [Number(b[1]), Number(b[2])] : null;
  const unit = (b?.[3] ?? under?.[2] ?? under?.[4] ?? above?.[2] ?? nudge?.[2])?.replace(/beat$/, 'beats') ?? null;
  return { dir: dir ?? (above ? 'up' : under?.[3] ? 'down' : null), band, ceiling: under ? Number(under[1] ?? under[3]) : null, floor: above ? Number(above[1]) : null, edge: edge ? { side: edge[1], at: Number(edge[2]) } : null, unit, ahead };
}

/**
 * Does a spoken line disagree with the screen the rider sees at that moment?
 * A push needs the screen to show under the band, an ease over it or a rest
 * marked hot (a band shown as settling means no correction is due); a band or ceiling said
 * for now must be the band shown, in the unit being coached.
 * Near max on a steady effort the screen shows the easy number to ride to (easeTo), so an ease line naming
 * it agrees, and one naming another number doesn't.
 * @param {{text: string, screen?: {zone: string|null, low: number, high: number, mode: string, hot?: boolean, easeTo?: number|null}}} line
 * @returns {string|null} why it contradicts, or null
 */
export function contradiction(line) {
  const s = line.screen;
  if (!s) return null;
  const c = readCue(line.text);
  // a nudge or warning that names a ceiling asks to ease (a step's own "Ease under" line just names its target)
  if (!c.dir && c.ceiling !== null && (line.kind === 'nudge' || line.kind === 'warn')) c.dir = 'down';
  if (c.dir === 'up' && s.zone !== 'below') return `says push, screen shows ${s.zone ?? 'nothing'}`;
  if (c.dir === 'down' && s.zone !== 'above' && !s.hot) return `says ease, screen shows ${s.zone ?? 'nothing'}`;
  if (c.ahead) return null;
  const unit = s.mode === 'hr' ? 'beats' : 'watts';
  const verdict = /\b(watts|beats), (?:under|over|on) target\b/.exec(line.text); // judged in the other unit
  if (verdict && verdict[1] !== unit) return `judges in ${verdict[1]}, screen coaches ${unit}`;
  // near max the heart-rate row eases to the power number too (F-35), so an ease line naming it in watts agrees
  const easeLine = s.easeTo && c.ceiling === s.easeTo && c.unit === 'watts';
  if ((c.band || c.ceiling || c.floor) && c.unit && c.unit !== unit && !easeLine) return `says ${c.unit}, screen coaches ${unit}`;
  if (c.band && (c.band[0] !== s.low || c.band[1] !== s.high)) return `says ${c.band.join(' to ')}, screen shows ${s.low} to ${s.high}`;
  if (c.edge && c.edge.at !== (c.edge.side === 'over' ? s.high : s.low)) return `says ${c.edge.side} ${c.edge.at}, screen shows ${s.low} to ${s.high}`;
  if (c.ceiling && c.ceiling !== s.high && !(s.easeTo && c.ceiling === s.easeTo)) return `says under ${c.ceiling}, screen shows up to ${s.easeTo ?? s.high}`;
  if (c.floor && c.floor !== s.low) return `says above ${c.floor}, screen shows from ${s.low}`;
  return null;
}

/** Lines that must never be dropped: step changes, choices and warnings. */
export const URGENT = Object.keys(KINDS).filter((k) => KINDS[k].p >= 3 || k === 'warn');

/**
 * Add up the ride as the rider would feel it.
 * @param {Array<{t: number, text: string, kind: string, spoken: boolean}>} lines
 * @param {Array<string|null>} zones zone each second: in, below, above, stopped or null
 * @param {number} total seconds ridden
 * @param {Array<string|null>} [settled] zones as settledZone judges them; inBandSettledPct is null without
 */
export function score(lines, zones, total, settled = null) {
  const heard = lines.filter((l) => l.spoken);
  const spoken = heard.filter((l) => !l.chime); // words; a chime takes no airtime
  const byKind = {};
  for (const l of spoken) byKind[l.kind] = (byKind[l.kind] ?? 0) + 1;
  const moving = zones.filter((z) => z && z !== 'stopped');
  const inBand = moving.filter((z) => z === 'in').length;

  // a nudge worked if the rider was back in the band within 30 s; heart rate
  // takes 90-120 s to answer a change in effort (TrainerRoad, Power vs Heart
  // Rate), so a beats nudge gets 120 s
  const nudges = spoken.filter((l) => askedWatts(l.text) !== 0);
  const within = (l) => (/\bbeats?\b|\bHeart rate (over|under) \d/.test(l.text) ? HR_LAG_MS / 1000 : 30);
  const worked = nudges.filter((l) => zones.slice(l.t / 1000, l.t / 1000 + within(l)).includes('in')).length;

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
  const contradicting = spoken.filter((l) => contradiction(l));
  return {
    minutes: +(total / 60).toFixed(1),
    spoken: spoken.length,
    dropped: lines.filter((l) => !l.spoken).length,
    perMin: +(spoken.length / (total / 60)).toFixed(2),
    byKind,
    busiestMinute: busiest,
    talkPct: +((talkMs / (total * 1000)) * 100).toFixed(1),
    inBandPct: moving.length ? Math.round((inBand / moving.length) * 100) : null,
    inBandSettledPct: settledPct(settled),
    nudges: nudges.length,
    nudgesWorkedPct: nudges.length ? Math.round((worked / nudges.length) * 100) : null,
    silentOutSec: silentOut,
    // an urgent line that tries again and is heard within 10 s wasn't lost
    droppedUrgent: lines.filter((l) => !l.spoken && URGENT.includes(l.kind) && !spoken.some((m) => m.kind === l.kind && m.t >= l.t && m.t <= l.t + 10000)).length,
    contradictions: contradicting.length,
    contradicting: contradicting.map((l) => ({ t: l.t, text: l.text, why: contradiction(l) })),
  };
}

/** Share in the band of the seconds settledZone counts. @param {Array<string|null>|null} settled */
function settledPct(settled) {
  const counted = (settled ?? []).filter((z) => z && z !== 'stopped');
  return counted.length ? Math.round((counted.filter((z) => z === 'in').length / counted.length) * 100) : null;
}
