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
 *   panel  Alex stands in for a rider who joined your group ride: each
 *          second Alex becomes a packet, sent through the same check a
 *          real phone's packet gets (duo.ts), and shows in the
 *          Riders view (riders-draw.ts)
 *
 * stepPartner is pure, for tests; partnerPacket runs once a
 * second from renderLab (lab.ts).
 */

import { ringAngle } from './ring.ts';
import { VERSION } from './duo.ts';
import { ran } from './kit/time/clock.ts';
import type { Dial } from './ring.ts';

/** The pretend partner. */
export const PARTNER = { name: 'Alex', ftp: 260, maxHr: 182, restHr: 58 };

/** HR settles toward its target with this time constant, in seconds. */
const HR_TAU = 30;

/**
 * A fresh partner, resting.
 */
export function createPartner(rand: () => number = Math.random, who = PARTNER) {
  return { bias: 0, watts: 0, pct: 0, hr: who.restHr, rpm: 0, lean: -6, rand };
}

/**
 * Move the partner on by dt seconds, following your share of FTP.
 * @param yourPct your power over your FTP (1 = at FTP)
 * @param dt seconds since the last step
 * @param yourRpm your cadence; Alex pedals a little slower
 * @param who the pretend rider: Alex, or the simulated
 *   friend who joins a group ride in Simulate (link-sim.ts)
 * */
export function stepPartner(s: ReturnType<typeof createPartner>, yourPct: number|null, dt: number, yourRpm: number|null = null, who: typeof PARTNER = PARTNER): typeof s {
  const r = s.rand;
  const fade = yourPct > 1 ? 0.0004 * dt : 0;
  s.bias = Math.min(0.08, Math.max(-0.12, s.bias + (r() - 0.5) * 0.012 * Math.sqrt(dt) - fade));
  s.pct = yourPct ? Math.max(0, yourPct * (1 + s.bias) + (r() - 0.5) * 0.03) : 0;
  s.watts = Math.round(s.pct * who.ftp);
  const share = Math.min(1, 0.32 + 0.56 * s.pct);
  const target = who.restHr + (who.maxHr - who.restHr) * (s.pct ? share : 0);
  s.hr += (target - s.hr) * (1 - Math.exp(-dt / HR_TAU));
  s.lean = Math.min(2, Math.max(-12, s.lean + (r() - 0.5) * 0.8 * Math.sqrt(dt)));
  s.rpm = yourRpm && s.pct ? Math.max(40, Math.round(yourRpm + s.lean)) : 0;
  return s;
}

let state = null;
let last = 0;

/** Put Alex's mark on the hero ring, made once per ring. */
function markRing(hero, f) {
  const svg: Found & Pick<Dial, 'ring'> = document.getElementById(`zr-${hero}`);
  if (!svg?.ring) return;
  let m: HTMLElement|SVGElement = svg.querySelector?.('.lp-mark');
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
 * Once a second while the partner experiment is on: move Alex on, mark the
 * ring, and return Alex's packet as text, the way it would arrive from
 * another phone.
 * @param now ms
 * */
export function partnerPacket(live: {watts: number|null, hr: number|null, rpm: number|null}, coach: {anchors: {power: number, hr: number}}, now: number = Date.now()): string {
  if (!state) {
    state = createPartner();
    // switched on mid-ride, Alex has been riding beside you: start at your share of max heart rate, not at rest,
    // so the panel never shows 115% FTP at 38% of max for its first minute (UI audit, P-316)
    if (live.watts && live.hr && coach.anchors.hr) state.hr = Math.max(PARTNER.restHr, Math.min(PARTNER.maxHr, PARTNER.maxHr * (live.hr / coach.anchors.hr)));
  }
  const dt = last ? ran(now, last) / 1000 : 1;
  last = now;
  const yourPct = live.watts && coach.anchors.power ? live.watts / coach.anchors.power : null;
  stepPartner(state, yourPct, dt, live.rpm);
  const hero = globalThis.document?.body?.dataset?.hero === 'hr' ? 'hr' : 'power';
  if (globalThis.document) markRing(hero, !yourPct ? 0 : hero === 'hr' ? state.hr / PARTNER.maxHr : state.pct);
  const on = Boolean(yourPct);
  return JSON.stringify({
    v: VERSION, id: 'alex', n: PARTNER.name, t: now,
    p: on ? Math.round(state.pct * 100) / 100 : null, w: on ? state.watts : null,
    h: Math.round((state.hr / PARTNER.maxHr) * 100) / 100, b: Math.round(state.hr), c: state.rpm || null,
  });
}
