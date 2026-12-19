/**
 * Fills the metric panels, grouped by what each number is for:
 * - Now: the big tiles, colored against the coach's band
 * - This ride: time, average and normalized power, energy, heart rate, time in band
 * - Fatigue: left/right balance, heart rate drift, watts per heartbeat
 * - Last ride: the same numbers frozen when the ride stops
 */

import { clock } from './metrics.js';
import { coachedWords } from './state-words.js';

const sentence = (s) => (s ? s[0].toUpperCase() + s.slice(1) : null);

const $ = (id) => document.getElementById(id);
const num = (v, digits = 0) => (v === null || v === undefined || Number.isNaN(v) ? '--' : v.toFixed(digits));

/**
 * Drift color, in TrainingPeaks' decoupling bands: under 5% steady, 5 to 10% some, over 10% a lot.
 * @param {number|null} pct
 * @returns {'ok'|'warn'|'bad'|''}
 */
export function driftTone(pct) {
  if (pct === null || pct === undefined) return '';
  if (pct < 5) return 'ok';
  return pct < 10 ? 'warn' : 'bad';
}

/**
 * Ride-average balance as "49 / 51".
 * @param {number|null} leftPct
 * @returns {string}
 */
export function balancePair(leftPct) {
  if (leftPct === null || leftPct === undefined) return '--';
  const l = Math.round(leftPct);
  return `${l} / ${100 - l}`;
}

/** Set one stat cell's value, and optionally its tone. */
function cell(id, text, tone = '') {
  const el = $(id);
  if (!el) return; // the compact ride grid shows only some cells
  el.textContent = text;
  el.dataset.tone = tone;
}

/**
 * Shares of active time under, in and over the band, in percent.
 * @param {{belowMs?: number, inBandMs: number, aboveMs?: number}} totals
 * @returns {{below: number, in: number, above: number}|null}
 */
export function zoneSplit(totals) {
  const below = totals?.belowMs ?? 0;
  const above = totals?.aboveMs ?? 0;
  const all = below + (totals?.inBandMs ?? 0) + above;
  if (!all) return null;
  return { below: (below / all) * 100, in: (totals.inBandMs / all) * 100, above: (above / all) * 100 };
}

/**
 * Left/right balance: the text under the watts and the split bar's share.
 * @param {HTMLElement} tile the power tile (holds the --left share)
 * @param {string} text from balanceText
 * @param {number|null} leftPct
 */
export function showBalance(tile, text, leftPct) {
  $('balance').textContent = text;
  const short = $('lr-short');
  if (short) short.textContent = text ? text.replace(/(\w) \d+ W (\d+)%/g, '$1 $2') : '';
  const share = leftPct === null || leftPct === undefined ? 50 : leftPct;
  tile.style.setProperty('--left', share.toFixed(1));
  tile.dataset.lr = leftPct === null || leftPct === undefined ? '' : 'on';
}

/**
 * @param {object} snap RideStats snapshot
 * @param {number|null} inBandPct
 * @param {string} [prefix] id prefix: 'ride' live, 'sum' for the summary
 * @param {object} [totals] coach totals, for the under / in / over bar
 */
export function renderRide(snap, inBandPct, prefix = 'ride', totals = null) {
  cell(`${prefix}-time`, clock(snap.movingMs));
  cell(`${prefix}-avg`, num(snap.avgWatts));
  cell(`${prefix}-np`, num(snap.np));
  cell(`${prefix}-kj`, num(snap.kj));
  cell(`${prefix}-hr`, num(snap.avgHr));
  cell(`${prefix}-band`, inBandPct === null ? '--' : `${Math.round(inBandPct)}%`);
  const bar = $(`${prefix}-zonebar`);
  const split = zoneSplit(totals);
  if (bar && split) for (const k of ['below', 'in', 'above']) bar.style.setProperty(`--${k}`, split[k].toFixed(1));
}

/**
 * @param {object} snap RideStats snapshot
 * @param {string} [prefix]
 */
export function renderFatigue(snap, prefix = 'fat') {
  cell(`${prefix}-balance`, balancePair(snap.avgLeftPct));
  cell(`${prefix}-drift`, snap.driftPct === null ? '--' : `${num(snap.driftPct, 1)}%`, driftTone(snap.driftPct));
  cell(`${prefix}-ef`, num(snap.ef, 2));
}

/**
 * Color the coached tile: in, below, above the band, or on hold.
 * @param {'hr'|'power'} mode
 * @param {string|null} zone
 * @param {string} phase
 */
export function colorTiles(mode, zone, phase) {
  const coached = mode === 'hr' ? 'tile-hr' : 'tile-watts';
  for (const id of ['tile-hr', 'tile-watts']) {
    $(id).dataset.zone = id !== coached ? '' : phase === 'stopped' ? 'hold' : zone ?? '';
  }
}

/**
 * Coach bar text: the band and what the coach sees.
 * @param {{mode: string, bandText: () => string}} coach
 * @param {string|null} zone
 * @param {string} phase
 * @param {boolean} riding
 */
export function renderCoachBar(coach, zone, phase, riding) {
  let state = 'Set your effort, then tap Start';
  if (riding) {
    if (phase === 'stopped') state = 'On hold, stopped';
    else if (phase === 'ramping') state = 'Easing back in';
    // heart rate near max on a steady effort (heart-guard.js): never "In your band" (held-out ho-11)
    else if (coach.hot?.kind === 'ease') state = 'Heart rate near max: ease off';
    else if (zone === 'settling') state = 'Heart rate catching up';
    else state = sentence(coachedWords({ dir: { in: 'ok', below: 'up', above: 'down' }[zone] })?.say) ?? 'Waiting for a reading'; // the zone rows' words (state-words.js)
  }
  $('coach-state').textContent = state;
  $('coach-state').dataset.zone = riding ? (phase === 'stopped' ? 'hold' : zone ?? '') : '';
}
