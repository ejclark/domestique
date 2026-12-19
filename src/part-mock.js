/**
 * Mock data for the parts gallery and the parts tests: one invented rider
 * in four states (on target, under, over, missing). Every value is made
 * up; the public repo holds no personal data (ADR 0003).
 */
import { sampleCurveRides } from './curve-ui.js';

/** The state names, in the order the gallery shows them. */
export const MOCK_STATES = ['on', 'under', 'over', 'missing'];

/** What each state means, as the gallery's caption. */
export const MOCK_LABELS = { on: 'On target', under: 'Under', over: 'Over', missing: 'No data' };

const CURVE = [5, 60, 300, 1200, 3600];
const curve = (ws) => CURVE.map((sec, i) => ({ sec, w: ws[i] }));

/** 90 s of one sample a second ending at NOW, wobbling around a level. */
export const NOW = Date.UTC(2026, 11, 19, 18, 0);
const history = (w, h, r) => Array.from({ length: 91 }, (_, k) => ({ t: NOW - (90 - k) * 1000, watts: Math.round(w + 9 * Math.sin(k / 4)), hr: Math.round(h - (90 - k) / 12), rpm: r, band: { power: [180, 200] } }));
const AHEAD = { power: [{ s0: 0, s1: 25, lo: 180, hi: 200 }, { s0: 25, s1: 85, lo: 100, hi: 130 }] };

/** Everything a part could read, filled for the on-target state. */
const BASE = {
  coach: { lead: 'power' },
  live: { power: 191, powerTrend: 4, hr: 151, hrTrend: 2, cadence: 89, history: history(191, 151, 89) },
  plan: { ahead: AHEAD },
  target: { power: [180, 200], hr: [142, 158], cadence: [85, 95] },
  rider: { ftp: 200, maxHr: 190 },
  ride: { inBand: 74 },
  bests: { curve: curve([720, 390, 262, 221, 188]), recent: curve([690, 372, 254, 214, 176]), rides: sampleCurveRides(NOW), saved: {} },
  recovery: { hrv: 54, hrvNormal: [46, 62], restingHr: 52, restingNormal: null, restingUsual: 52 /* the app keeps an average, not a range */, sleep: 7.6, sleepNeed: [7, 9], source: 'Garmin', verdict: { state: 'on', words: 'Hard session is fine' } },
  time: { now: NOW },
  strength: { lift: 'Dumbbell bench press', set: [2, 3], load: 40, reps: 10, repTarget: [8, 12], restLeft: 45, restTarget: 90 },
  fuel: { protein: 150, proteinTarget: [140, 170], kcal: 2550, kcalTarget: [2400, 2800] },
  ship: { pushToLive: 34, target: 40, perHour: 6, redMin: 0, reverts: 0 },
};

/** Per state, the groups that change from BASE. */
const CHANGES = {
  on: {},
  under: {
    live: { power: 163, powerTrend: -9, hr: 131, hrTrend: -3, cadence: 76, history: history(163, 131, 76) },
    ride: { inBand: 41 },
    bests: { recent: curve([610, 330, 228, 190, 160]), rides: sampleCurveRides(NOW).slice(0, 1) },
    recovery: { hrv: 38, restingHr: 59, sleep: 5.9, verdict: { state: 'under', words: 'Easy ride or rest' } },
    strength: { reps: 6, restLeft: 0 },
    fuel: { protein: 96, kcal: 1850 },
    ship: { pushToLive: 31, perHour: 2, redMin: 0, reverts: 0 },
  },
  over: {
    coach: { lead: 'hr' },
    live: { power: 238, powerTrend: 16, hr: 171, hrTrend: 5, cadence: 104, history: history(238, 171, 104) },
    ride: { inBand: 58 },
    recovery: { hrv: 71, restingHr: 45, sleep: 9.6, verdict: { state: 'on', words: 'Hard session is fine' } },
    strength: { reps: 14, restLeft: 70 },
    fuel: { protein: 188, kcal: 3150 },
    ship: { pushToLive: 92, perHour: 9, redMin: 14, reverts: 2 },
  },
  missing: {
    live: { power: null, powerTrend: null, hr: null, hrTrend: null, cadence: null, history: [] },
    ride: { inBand: null },
    bests: { curve: [], recent: [], rides: [] },
    recovery: { hrv: null, restingHr: null, sleep: null, source: null, verdict: null },
    strength: { lift: null, set: null, load: null, reps: null, restLeft: null },
    fuel: { protein: null, kcal: null },
    ship: { pushToLive: null, perHour: null, redMin: null, reverts: null },
  },
};

/**
 * The full data for one state, as a fresh object (safe to change).
 * @param {string} state one of MOCK_STATES
 */
export function mockData(state = 'on') {
  const out = structuredClone(BASE);
  for (const [g, vals] of Object.entries(CHANGES[state] ?? {})) Object.assign(out[g], structuredClone(vals));
  return out;
}
