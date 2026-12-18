/**
 * The three pillars: heart rate, power and cadence. Every other number on
 * the ride comes down to these, so Focus shows them as one row, always in
 * the same places, each with one arrow that says what to do:
 *
 *   ▲ more   ▼ less   • hold
 *
 * The coached metric's arrow is the goal (power ▲ to reach the band). The
 * others say how, or what to expect: when power is coached, cadence points
 * at the easy fix (spin faster, or slower) while it stays in a sensible
 * range, and in a rest heart rate shows ▼, the way it should go. When heart
 * rate is coached, power is the lever, so its arrow does the asking, unless
 * heart rate is already on its way ("settling"), when everything holds.
 *
 * The pillar to act on is marked so the page can pulse it.
 *
 * Each pillar also carries its last minute as a trace with the target lit
 * behind it (spark.js), and the two that are not on the big dial ride on
 * it as an inner zone ring with cadence at its end (rings.js), so one
 * instrument shows every system.
 *
 * pillarArrows is pure and tested; renderPillars fills the page.
 */

import { meterScale, meterBand } from './meters.js';
import { pushSample, drawSpark } from './spark.js';
import { innerKey, ringItem, drawInner } from './rings.js';
import { drawRail } from './zone-rail.js';

export const SPIN = { low: 70, high: 105 }; // where a cadence change is a fair ask
export const SWEET = [80, 95];

/**
 * Which side of a band a value is on.
 * @param {number|null} v
 * @param {number} low
 * @param {number} high
 * @param {boolean} [ceilingOnly] below counts as in (a rest's power)
 * @returns {'below'|'in'|'above'|null}
 */
export function side(v, low, high, ceilingOnly = false) {
  if (!v) return null;
  if (v > high) return 'above';
  if (v < low && !ceilingOnly) return 'below';
  return 'in';
}

const toDir = (s) => (s === 'below' ? 'up' : s === 'above' ? 'down' : s === 'in' ? 'hold' : null);

/**
 * Cadence's arrow when power needs to move: the spin change that would close
 * the gap at the same resistance, if it lands in a fair range; else hold
 * (the resistance knob is the fix). With power fine, it only steers a
 * cadence that has wandered far out of range.
 * @param {'up'|'down'|'hold'|null} powerDir
 * @param {{watts: number|null, rpm: number|null}} live
 * @param {number|null} target watts the band edge to reach
 */
export function cadenceDir(powerDir, live, target) {
  const rpm = live.rpm;
  if (!rpm || rpm < 30) return null;
  if ((powerDir === 'up' || powerDir === 'down') && live.watts && target) {
    const need = (rpm * target) / live.watts;
    if (powerDir === 'up') return need <= SPIN.high && need - rpm >= 1 ? 'up' : 'hold';
    return need >= SPIN.low && rpm - need >= 1 ? 'down' : 'hold';
  }
  if (rpm < SPIN.low) return 'up';
  if (rpm > 115) return 'down';
  return 'hold';
}

/**
 * The three arrows, and which pillar to act on.
 * @param {{mode: 'hr'|'power', low: number, high: number, ceilingOnly?: boolean, settling?: boolean}} coach
 * @param {{hr: number|null, watts: number|null, rpm: number|null}} live
 * @param {string|null} kind step kind, or null on a steady ride
 * @returns {{hr: string|null, power: string|null, cadence: string|null, act: string|null, calm: string|null}}
 *   calm names a pillar whose arrow is what's happening, not an ask
 */
export function pillarArrows(coach, live, kind) {
  const out = { hr: null, power: null, cadence: null, act: null, calm: null };
  if (coach.mode === 'power') {
    const s = side(live.watts, coach.low, coach.high, coach.ceilingOnly);
    out.power = toDir(s);
    const target = s === 'below' ? coach.low : s === 'above' ? coach.high : null;
    out.cadence = cadenceDir(out.power, live, target);
    if (s === 'below' || s === 'above') out.act = 'power';
    if (kind === 'rest' && live.hr) {
      out.hr = 'down';
      out.calm = 'hr';
    }
    return out;
  }
  const s = side(live.hr, coach.low, coach.high);
  out.hr = toDir(s);
  if (coach.settling && (s === 'below' || s === 'above')) {
    out.calm = 'hr';
    out.power = live.watts ? 'hold' : null;
    out.cadence = cadenceDir('hold', live, null);
    return out;
  }
  out.power = live.watts ? out.hr : null;
  out.cadence = cadenceDir(out.power, live, out.power === 'up' ? live.watts * 1.1 : out.power === 'down' ? live.watts * 0.9 : null);
  if (s === 'below' || s === 'above') out.act = live.watts ? 'power' : 'hr';
  return out;
}

const GLYPH = { up: '▲', down: '▼', hold: '•' };
const $ = (id) => document.getElementById(id);
const set = (id, text) => {
  const el = $(id);
  if (el && el.textContent !== text) el.textContent = text;
};
const fmt = (v) => (v ? String(Math.round(v)) : '--');

/**
 * Fill the pillar row once a second.
 * @param {object} coach
 * @param {{hr: number|null, watts: number|null, rpm: number|null}} live
 * @param {string|null} kind
 * @param {'hr'|'power'} hero the metric on the big dial
 */
export function renderPillars(coach, live, kind, hero) {
  const row = $('pillars');
  if (!row) return;
  const a = pillarArrows(coach, live, kind);
  const unit = coach.mode === 'hr' ? 'bpm' : 'W';
  const band = coach.ceilingOnly ? `under ${coach.high}` : `${coach.low}–${coach.high}`;
  const sub = {
    hr: coach.mode === 'hr' ? `${band} ${unit}` : 'bpm',
    power: coach.mode === 'power' ? `${band} ${unit}` : 'watts',
    cadence: `rpm · ${SWEET[0]}–${SWEET[1]}`,
  };
  const vals = { hr: live.hr, power: live.watts, cadence: live.rpm };
  for (const k of ['hr', 'power', 'cadence']) {
    const p = $(`pl-${k}`);
    if (!p) continue;
    p.dataset.dir = a[k] ?? '';
    p.dataset.act = String(a.act === k);
    p.dataset.calm = String(a.calm === k);
    p.dataset.lead = String(hero === k);
    set(`pv-${k}`, fmt(vals[k]));
    set(`pa-${k}`, a[k] ? GLYPH[a[k]] : '');
    set(`ps-${k}`, sub[k]);
    pushSample(TRACE[k], vals[k]);
    const svg = $(`pm-${k}`);
    if (svg) drawSpark(svg, TRACE[k], meterScale(k, coach), meterBand(k, coach, SWEET));
    drawRail(svg, k, coach, vals[k], SWEET);
  }
  const k = innerKey(hero);
  const item = { k, v: vals[k], ...ringItem(k, coach, vals[k], SWEET), dir: a[k], act: a.act === k, calm: a.calm === k };
  const rpm = live.rpm;
  const cad = { v: rpm, dir: a.cadence, act: a.act === 'cadence', inBand: !!rpm && rpm >= SWEET[0] && rpm <= SWEET[1] };
  drawInner($(`zr-${hero}`), true, item, cad, coach);
  drawInner($(`zr-${hero === 'hr' ? 'power' : 'hr'}`), false);
}

/** A rolling minute of readings per pillar, for the traces. */
const TRACE = { hr: [], power: [], cadence: [] };

/** Start the traces over (a new ride). */
export function resetPillars() {
  for (const k of Object.keys(TRACE)) TRACE[k].length = 0;
}
