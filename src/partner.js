/**
 * Lab: a simulated riding partner, to learn which numbers matter when two
 * riders share a screen, before building real multiplayer.
 *
 * Alex has a different FTP and max heart rate, and rides your relative
 * effort with a slowly drifting bias (some days stronger, fading on long
 * efforts above FTP). Raw watts between two riders say little; share of
 * FTP and zone say whether you're riding together. The Lab shows both so
 * the difference is visible:
 *
 *   dial   a cyan mark on the hero ring at Alex's share of FTP (power) or
 *          of max heart rate (heart rate), on the same scale as yours
 *   chip   "Alex 108% · 281 W · HR 86%" and how that compares with you
 *
 * stepPartner and compare are pure, for tests; renderPartner runs once a
 * second from renderLab (lab.js).
 */

import { POWER_ZONES, zoneIndex } from './zones.js';
import { ringAngle } from './ring.js';

/** The pretend partner. */
export const PARTNER = { name: 'Alex', ftp: 260, maxHr: 182, restHr: 58 };

/** HR settles toward its target with this time constant, in seconds. */
const HR_TAU = 30;

/**
 * A fresh partner, resting.
 * @param {() => number} [rand]
 */
export function createPartner(rand = Math.random) {
  return { bias: 0, watts: 0, pct: 0, hr: PARTNER.restHr, rand };
}

/**
 * Move the partner on by dt seconds, following your share of FTP.
 * @param {ReturnType<typeof createPartner>} s
 * @param {number|null} yourPct your power over your FTP (1 = at FTP)
 * @param {number} dt seconds since the last step
 * @returns {typeof s}
 */
export function stepPartner(s, yourPct, dt) {
  const r = s.rand;
  const fade = yourPct > 1 ? 0.0004 * dt : 0;
  s.bias = Math.min(0.08, Math.max(-0.12, s.bias + (r() - 0.5) * 0.012 * Math.sqrt(dt) - fade));
  s.pct = yourPct ? Math.max(0, yourPct * (1 + s.bias) + (r() - 0.5) * 0.03) : 0;
  s.watts = Math.round(s.pct * PARTNER.ftp);
  const share = Math.min(1, 0.32 + 0.56 * s.pct);
  const target = PARTNER.restHr + (PARTNER.maxHr - PARTNER.restHr) * (s.pct ? share : 0);
  s.hr += (target - s.hr) * (1 - Math.exp(-dt / HR_TAU));
  return s;
}

/**
 * How the partner's effort compares with yours, in words.
 * @param {{pct: number, watts: number}} you
 * @param {{pct: number, watts: number, hr: number}} them
 * @returns {{text: string, note: string, together: boolean}}
 */
export function compare(you, them) {
  const zy = zoneIndex(you.pct, 1, POWER_ZONES);
  const zt = zoneIndex(them.pct, 1, POWER_ZONES);
  const text = `${PARTNER.name} ${Math.round(them.pct * 100)}% · ${them.watts} W · HR ${Math.round((them.hr / PARTNER.maxHr) * 100)}%`;
  if (zy < 0 || zt < 0) return { text, note: '', together: false };
  const apart = Math.round(Math.abs(them.watts - you.watts));
  const d = zt - zy;
  const note = !d
    ? `Together in Z${zy + 1} · ${apart} W apart`
    : `${Math.abs(d)} zone${Math.abs(d) > 1 ? 's' : ''} ${d > 0 ? 'harder' : 'easier'} than you`;
  return { text, note, together: !d };
}

let state = null;
let last = 0;

/** Put Alex's mark on the hero ring, made once per ring. */
function markRing(hero, f) {
  const svg = document.getElementById(`zr-${hero}`);
  if (!svg?.ring) return;
  let m = svg.querySelector?.('.lp-mark');
  if (!m && svg.ring.dot && document.createElementNS) {
    const NS = 'http://www.w3.org/2000/svg';
    m = document.createElementNS(NS, 'g');
    m.setAttribute('class', 'lp-mark');
    const tri = document.createElementNS(NS, 'path');
    tri.setAttribute('d', 'M100 -6L95 -14L105 -14Z');
    m.appendChild(tri);
    m.style.transformOrigin = '100px 100px';
    svg.insertBefore ? svg.insertBefore(m, svg.ring.dot) : svg.appendChild(m);
  }
  if (!m) return;
  m.style.opacity = f ? '1' : '0';
  if (f) m.style.transform = `rotate(${ringAngle(f, svg.ring.scale).toFixed(1)}deg)`;
}

/**
 * Once a second while the partner experiment is on.
 * @param {{watts: number|null, hr: number|null}} live
 * @param {{anchors: {power: number, hr: number}}} coach
 * @param {number} [now] ms
 */
export function renderPartner(live, coach, now = Date.now()) {
  const el = document.getElementById('lab-partner');
  if (!el) return;
  state ??= createPartner();
  const dt = last ? Math.min(5, Math.max(0, (now - last) / 1000)) : 1;
  last = now;
  const yourPct = live.watts && coach.anchors.power ? live.watts / coach.anchors.power : null;
  stepPartner(state, yourPct, dt);
  el.hidden = !yourPct;
  const hero = document.body.dataset.hero === 'hr' ? 'hr' : 'power';
  markRing(hero, !yourPct ? 0 : hero === 'hr' ? state.hr / PARTNER.maxHr : state.pct);
  if (!yourPct) return;
  const c = compare({ pct: yourPct, watts: live.watts }, state);
  el.dataset.together = String(c.together);
  const [t, n] = el.children ?? [];
  if (t && t.textContent !== c.text) t.textContent = c.text;
  if (n && n.textContent !== c.note) n.textContent = c.note;
}
