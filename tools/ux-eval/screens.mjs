/**
 * Screens as plain text, built with the app's own code, for blind-rider
 * prompts (tools/ux-eval). Each builder returns what a rider would read on
 * that screen and, for the live ride, what they just heard.
 *
 * - live: rides the real Coach, Workout and Director on a virtual clock with
 *   a replay persona (tools/replay/riders.mjs) up to a chosen second, then
 *   reads the workout panel, the watch line and the Focus zone bars (or the
 *   Workout view's lanes and story) as the page draws them.
 * - summary: rideSummary + summaryParts on a made-up ride (sample-rides.js
 *   or a plain synthetic one), the same call the app's sample buttons make.
 * - history: the past-rides list lines.
 * - start / settings: index.html's own markup for those parts, with the
 *   preflight rows and workout cards filled in as their modules word them.
 */
import { readFileSync } from 'node:fs';
import { installFakeDom, memoryStorage } from '../replay/fake-dom.mjs';
import { Rider } from '../replay/riders.mjs';
import { Coach, DEFAULT_BAND } from '../../src/coach.js';
import { Director } from '../../src/director.js';
import { Workout } from '../../src/workout.js';
import { PLANS, planSec } from '../../src/plan.js';
import { statusCue } from '../../src/cue.js';
import { RideStats } from '../../src/metrics.js';
import { renderInstructions } from '../../src/instructions.js';
import { watchItems } from '../../src/spotlight.js';
import { shownZone } from '../../src/ride-state.js';
import { TraceView } from '../../src/trace.js';
import { applyHrThreshold } from '../../src/zones.js';
import { rideSummary, summaryParts } from '../../src/summary.js';
import { listLine } from '../../src/history.js';
import { freeRide, strapOnlyRide, vo2Workout } from '../../src/sample-rides.js';
import { TARGETS } from '../../src/plan.js';
import { lastTime } from '../../src/last-time.js';
// W3 reshapes the start screen often: namespace imports, so a renamed export blanks one line instead of breaking every prompt
import * as preflight from '../../src/preflight.js';
import * as steps from '../../src/start-steps.js';
import { clock } from '../../src/zones.js';
import { htmlToText } from './text.mjs';

const START = Date.UTC(2026, 0, 1, 12);
const T0 = Date.UTC(2026, 11, 18, 23, 0);
const TZ = 'America/Chicago';

/** Rider profiles a task can name. */
export const PROFILES = {
  owner: { ftp: 200, maxHr: 190, lthr: 173 },
  new: { ftp: 200, maxHr: 190, lthr: null },
};

/**
 * The live ride at one second.
 * @param {{plan?: string, mode?: 'hr'|'power', persona?: string, at: number, profile?: string, view?: 'focus'|'workout', seed?: number}} o
 */
export function liveScreen(o) {
  const { plan = 'vo2', mode = 'power', persona = 'steady', at, profile = 'owner', view = 'focus', seed = 7 } = o;
  const p = PROFILES[profile];
  applyHrThreshold(p.lthr, p.maxHr);
  const restore = installFakeDom();
  const realNow = Date.now;
  let vt = START;
  Date.now = () => vt;
  try {
    globalThis.document.body.dataset.view = view === 'workout' ? 'all' : 'focus';
    const heard = [];
    const rider = new Rider(persona, { seed });
    const director = new Director({ speak() {}, chime() {}, now: () => vt });
    const say = (text, kind = 'info') => {
      if (!text) return false;
      const spoken = director.say(text, kind);
      if (spoken) { heard.push({ t: vt, text }); rider.hear(text); }
      return spoken;
    };
    const coach = new Coach({ mode });
    coach.bands = { ...DEFAULT_BAND };
    coach.anchors = { hr: p.maxHr, power: p.ftp, lthr: p.lthr };
    const workout = new Workout({ say: (t, k = 'step') => say(t, k), tone: () => {}, onBand() {}, storage: memoryStorage() });
    workout.strip = null; // a canvas: nothing a text prompt can show, and drawing it on the fake DOM is most of the run time
    if (!workout.start(coach, vt, false, plan)) say(`Coach is ready. ${mode === 'hr' ? 'Heart rate' : 'Power'} band ${coach.bandText()}.`, 'step');
    const stats = new RideStats();
    const trace = new TraceView(null); // drawn only on the last second; earlier ones just count history and zone time
    let live = null;
    let phase = 'rolling';
    for (let sec = 1; sec <= at; sec++) {
      vt += 1000;
      const t = workout.plan && !workout.plan.done ? workout.targetWatts() : null;
      const mid = (coach.low + coach.high) / 2;
      live = rider.next(t ?? { watts: coach.mode === 'power' ? mid : Math.max(60, (mid - 95) / 0.42), kind: 'steady', ms: 0 });
      // the replay rider's heart rate can run past max; a real heart can't, so a prompt never shows it
      if (live.hr != null) live = { ...live, hr: Math.min(live.hr, p.maxHr - 1) };
      stats.add({ t: vt, ...live });
      const u = coach.update(vt, live);
      phase = u.phase;
      workout.tick({ now: vt, live, phase });
      if (u.cue) say(u.cue, 'nudge');
      if ((!workout.plan || workout.plan.done) && sec % 60 === 0) say(`${statusCue(live)} ${coach.statusLine()}`.trim(), 'info');
      if (sec === at) trace.el = { innerHTML: '' };
      trace.update({ live, coach, plan: workout.plan, now: vt, drift: stats.snapshot().driftPct, bars: view !== 'workout' });
    }
    const el = (id) => globalThis.document.getElementById(id);
    el('plan').style = { setProperty() {} }; // the fake DOM's style is a plain object
    renderInstructions(coach, workout.plan);
    workout.render(workout.plan?.current(), live);
    const v = mode === 'hr' ? live.hr : live.watts;
    const zone = shownZone(phase, coach.settling, coach.zoneOf(v));
    const items = watchItems({ live, snap: stats.snapshot(), mode, zone, phase });
    const txt = (id) => htmlToText(String(el(id).textContent || el(id).innerHTML || ''));
    const watch = items.length ? items[0].text + (items.length > 1 ? `  +${items.length - 1}` : '') : 'All clear';
    const out = [
      `[Ride bar] ${clock(at * 1000)}   Focus | Workout | Lab   (${view === 'workout' ? 'Workout' : 'Focus'} view showing)   sensors: HR PWR`,
      `[Workout panel] ${txt('plan-step')}   ${txt('plan-do')}   ${txt('plan-left')}`,
      `Watch: ${watch}`,
      txt('plan-next') && `Next: ${txt('plan-next')}`,
      txt('level-chip') && `Plan note: ${txt('level-chip')}`,
      '[Main panel]',
      htmlToText(trace.el.innerHTML),
      view === 'workout' && `[Interval by interval]\n${htmlToText(String(el('story').innerHTML || ''))}`,
      `[Effort control] −1%   target ${coach.low}–${coach.high} ${mode === 'hr' ? 'bpm' : 'W'}   +1%`,
      '[Buttons] Lap   Pause   Hold to stop',
    ].filter(Boolean);
    const recent = heard.filter((h) => vt - h.t <= 45000).map((h) => `"${h.text}" (${Math.round((vt - h.t) / 1000)} s ago)`);
    return { screen: out.join('\n'), heard: recent };
  } finally {
    Date.now = realNow;
    restore();
  }
}

/** A plain synthetic ride: [seconds, share of FTP] blocks, with a little wobble. */
function blocks(list, ftp, t0 = T0) {
  let s = 1;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const out = [];
  let hr = 95;
  for (const [len, k] of list) {
    for (let i = 0; i < len; i++) {
      const watts = Math.round(ftp * k + (r() - 0.5) * 14);
      hr += (100 + (watts / ftp) * 70 + (out.length / 60) * 0.08 - hr) / 25;
      out.push({ t: t0 + out.length * 1000, watts, hr: Math.round(hr), rpm: Math.round(88 + (r() - 0.5) * 6) });
    }
  }
  return out;
}

/** The made-up rides a summary task can name. */
const RIDES = {
  easy: (p) => ({ samples: blocks([[3600, 0.55]], p.ftp), free: true }),
  steady: (p) => ({ samples: blocks([[600, 0.6], [2400, 0.78], [600, 0.55]], p.ftp), free: true }),
  pushing: (p) => ({ samples: freeRide(T0, p.ftp), free: true }),
  strap: () => ({ samples: strapOnlyRide(T0), free: true, speedEst: false }),
  workout: (p) => {
    const { samples, intervals } = vo2Workout(T0, p.ftp);
    const plan = '5 × 3 min VO2';
    const past = [{ at: T0 - 10 * 86400000, plan, intervals: intervals.map((w, i) => w - [6, 6, 6, 7, 9][i]) }];
    return { samples, free: false, planName: plan, intervals, lastRun: lastTime({ plan, intervals }, past), checks: intervals.map((watts) => ({ watts, band: TARGETS.work.power.map((k) => Math.round(k * p.ftp)) })) };
  },
};

/** Build a summary for one made-up ride. */
function summaryFor(ride, profile) {
  const p = PROFILES[profile];
  applyHrThreshold(p.lthr, p.maxHr);
  const r = RIDES[ride](p);
  const sim = new RideStats();
  for (const s of r.samples) sim.add(s);
  const snap = sim.snapshot();
  const { samples, ...rest } = r;
  return rideSummary({ samples, np: snap.np, movingMs: snap.movingMs, ftp: p.ftp, maxHr: p.maxHr, lthr: p.lthr, elapsedMs: snap.elapsedMs, driftPct: snap.driftPct, speedEst: true, baselineRides: [], timeZone: TZ, now: T0 + samples.length * 1000, ...rest });
}

/**
 * The after-ride summary: what shows, then what is folded under its More.
 * @param {{ride: keyof RIDES, profile?: string}} o
 */
export function summaryScreen({ ride, profile = 'owner' }) {
  const { top, more } = summaryParts(summaryFor(ride, profile));
  return { screen: `[After-ride summary]\n${htmlToText(top)}\n\n▸ More (folded; the rider can tap to open)\n${htmlToText(more)}` };
}

/** The past-rides list on the start screen. */
export function historyScreen({ profile = 'owner' } = {}) {
  const rides = ['steady', 'workout', 'pushing', 'easy'].map((k, i) => ({ id: T0 - i * 2 * 86400000, sum: summaryFor(k, profile) }));
  return { screen: `[Start screen, below Start]\n▸ Past rides (opened)\n${rides.map((r) => `[button: ${listLine(r, TZ)}]`).join('\n')}` };
}

const page = () => readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

/**
 * The start screen before a ride: steps, preflight rows, workout cards.
 * @param {{hr?: string, power?: string, speed?: string, profile?: string}} o sensor states (preflight.js checkState)
 */
export function startScreen({ hr = 'off', power = 'off', speed = 'off', profile = 'owner' } = {}) {
  const p = PROFILES[profile];
  const states = { hr, power, speed };
  const rows = Object.entries(states).map(([k, s]) => {
    const v = preflight.rowView(k, s, { value: s === 'live' ? (k === 'hr' ? '72 bpm' : k === 'power' ? '0 W' : '0 mph') : null });
    return `[button: ${{ hr: 'Heart rate strap', power: 'Power pedals', speed: 'Speed sensor' }[k]} — ${v.value} — ${v.hint}]`;
  });
  const ready = preflight.readiness(states);
  const own = { power: profile === 'owner', hr: profile === 'owner' };
  const numbers = preflight.numbersLine?.({ ftp: p.ftp, maxHr: p.maxHr, own }) ?? preflight.baseText?.(p.ftp, p.maxHr) ?? '';
  const key = steps.wordsKey ? htmlToText(steps.wordsKey()) : '';
  const cards = Object.values(PLANS).map((pl) => `[card: ${pl.name} · ${pl.steps.length ? `${Math.round(planSec(pl.steps) / 60)} min` : 'open-ended'} · ${pl.blurb}]`);
  const html = page();
  const head = htmlToText(html.slice(html.indexOf('<header class="brandbar'), html.indexOf('<p class="sim-note')));
  return {
    screen: [
      '[Start screen]', head,
      `Preflight   ${ready.summary}`, ...rows, '[button: Next: pick a workout]',
      'Workout', ...cards, key, numbers,
      `[button: ${ready.start}]`,
      '▸ Past rides (tap to open)   ▸ Your power curve (tap to open)   ▸ Why Domestique (tap to open)   ▸ More (tap to open)   ▸ Settings (tap to open)   ▸ Lab (tap to open)',
    ].join('\n'),
  };
}

/** Settings, opened, with the profile's numbers filled in. */
export function settingsScreen({ profile = 'owner' } = {}) {
  const p = PROFILES[profile];
  const html = page();
  const i = html.indexOf('<summary>Settings</summary>');
  let part = html.slice(i, html.indexOf('</details>', i));
  const fill = { 'max-hr': p.maxHr, ftp: p.ftp, lthr: p.lthr, 'band-low': 140, 'band-high': 155 };
  for (const [id, val] of Object.entries(fill)) if (val != null) part = part.replace(new RegExp(`(<input id="${id}")`), `$1 value="${val}"`);
  return { screen: `[Settings, opened]\n${htmlToText(part)}` };
}

/** Every screen builder, by the name a task uses. */
export const SCREENS = { live: liveScreen, summary: summaryScreen, history: historyScreen, start: startScreen, settings: settingsScreen };
