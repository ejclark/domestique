/**
 * Spotlight: when something needs the rider's attention, light up the
 * number it is about, and say it out loud. A rider glances at the screen
 * now and then, so time-sensitive words on it get missed; the screen shows
 * where (the lit tile), the voice says what. The band itself is the coach's
 * to speak, so only the other items (drift, balance, cadence) are said
 * here, once each, then not again for a few minutes.
 *
 * The watch line under the dial still exists for the All view's numbers
 * lens; during a ride in Focus it is hidden (output.css).
 *
 * watchItems and spokenFor are pure and tested; showSpotlight paints the
 * page and speaks.
 */

import { flash } from './fx.js';

const BALANCE_OFF = 4; // points off 50/50 before balance is worth a look
const CADENCE = { low: 70, high: 115 };
const PEDALING_W = 40;

const NAME = { power: { short: 'Power', long: 'Power meter' }, hr: { short: 'Heart rate', long: 'Heart rate' }, speed: { short: 'Speed sensor', long: 'Speed sensor' } };
const TILE = { power: 'tile-watts', hr: 'tile-hr', speed: 'tile-mph' };

/**
 * What to show and say when a sensor goes quiet or comes back, and what the
 * coach falls back to. Losing the coached sensor stops the band cues (the
 * coach can't judge a band it can't read; coach.js zoneOf(null)), while a
 * workout's steps still change on time; losing the other sensor leaves the
 * coaching as it was. Speed falls back to the estimate from power (app.js).
 * @param {'power'|'hr'|'speed'} kind
 * @param {'lost'|'back'} change
 * @param {{mode: 'hr'|'power', planned: boolean}} s
 * @returns {{screen: string, say: string|null, kind: string, tone: 'warn'|'bad'}}
 */
export function lossLine(kind, change, { mode, planned }) {
  const n = NAME[kind];
  const coached = kind === mode;
  if (change === 'back') {
    if (kind === 'speed') return { screen: '', say: null, kind: 'warn', tone: 'warn' };
    return { screen: '', say: coached ? `${n.short} back. Coaching resumes.` : `${n.short} back.`, kind: 'warn', tone: 'warn' };
  }
  if (kind === 'speed') return { screen: 'Speed sensor lost: speed estimated from power', say: null, kind: 'warn', tone: 'warn' };
  if (coached) {
    return {
      screen: `${n.short} lost: ride by feel${planned ? ', steps still on time' : ''}`,
      say: `${n.long} lost. ${planned ? 'Steps still change on time; ride' : 'Ride'} by feel until it's back.`,
      kind: 'step',
      tone: 'bad',
    };
  }
  const other = mode === 'hr' ? 'Heart rate' : 'Power';
  return { screen: `${n.short} lost: ${other.toLowerCase()} coaching carries on`, say: `${n.long} lost. ${other} coaching carries on.`, kind: 'warn', tone: 'warn' };
}

/**
 * What to watch right now, most important first. A lost sensor comes first:
 * a band the coach can't read must never read "All clear".
 * @param {{live: object, snap: object, mode: 'hr'|'power', zone: string|null, phase: string,
 *   lost?: string[], planned?: boolean}} s
 * @returns {{key: string, target: string, tone: 'calm'|'warn'|'bad', text: string}[]}
 */
export function watchItems({ live, snap, mode, zone, phase, lost = [], planned = false }) {
  const items = [];
  const byWeight = [...lost].sort((a, b) => (b === mode) - (a === mode));
  for (const kind of byWeight) {
    const l = lossLine(kind, 'lost', { mode, planned });
    items.push({ key: `lost-${kind}`, target: TILE[kind], tone: l.tone, text: l.screen });
  }
  const active = phase !== 'stopped' && phase !== 'ramping';
  if (active && zone === 'settling') {
    // heart rate following a new target: the rider has done their part
    items.push({ key: 'band', target: 'tile-hr', tone: 'calm', text: 'Heart rate catching up to the new target' });
  }
  if (active && (zone === 'below' || zone === 'above')) {
    items.push({
      key: 'band',
      target: mode === 'hr' ? 'tile-hr' : 'tile-watts',
      tone: zone === 'above' ? 'bad' : 'warn',
      text: `${mode === 'hr' ? 'Heart rate' : 'Power'} ${zone === 'above' ? 'over' : 'under'} your band`,
    });
  }
  const drift = snap?.driftPct;
  if (drift !== null && drift !== undefined && drift >= 5) {
    items.push({ key: 'drift', target: 'fat-drift', tone: drift >= 10 ? 'bad' : 'warn', text: `Heart rate drifting ${drift.toFixed(1)}%` });
  }
  const pedaling = active && live.watts !== null && live.watts > PEDALING_W;
  if (pedaling && live.leftPct !== null && Math.abs(live.leftPct - 50) >= BALANCE_OFF) {
    const l = Math.round(live.leftPct);
    items.push({ key: 'balance', target: 'balance', tone: 'warn', text: `Balance ${l} / ${100 - l}` });
  }
  if (pedaling && live.rpm) {
    if (live.rpm < CADENCE.low) items.push({ key: 'cadence', target: 'tile-rpm', tone: 'warn', text: `Cadence low, ${Math.round(live.rpm)} rpm` });
    else if (live.rpm > CADENCE.high) items.push({ key: 'cadence', target: 'tile-rpm', tone: 'warn', text: `Cadence high, ${Math.round(live.rpm)} rpm` });
  }
  return items;
}

/**
 * The words to say for a watch item, or null for the band (the coach's).
 * @param {{key: string, text: string}} item
 * @param {object} live
 * @param {object} snap
 * @returns {string|null}
 */
export function spokenFor(item, live, snap) {
  if (item.key === 'drift') {
    // say it plainly, with the likely cause and the fix: heart rate control drives the rest (Eric, Dec 19)
    const pct = snap?.driftPct;
    const by = Number.isFinite(pct) ? ` ${Math.round(pct)} percent` : '';
    // against what (metrics.js: second half against first) and the action, as the screen line says
    return `Heart rate up${by} at the same power as the first half of the ride. Likely heat or thirst: drink.`;
  }
  if (item.key === 'balance' && live?.leftPct !== null && live?.leftPct !== undefined) {
    const l = Math.round(live.leftPct);
    return `Balance ${l} ${100 - l}. Even out your stroke.`;
  }
  if (item.key === 'cadence' && live?.rpm) {
    const r = Math.round(live.rpm);
    return r < CADENCE.low ? `Cadence ${r}. Spin a little quicker.` : `Cadence ${r}. Ease the spin a little.`;
  }
  return null;
}

const SAY_AGAIN_MS = 180000;
let lit = [];
let lastTop = null;
let shown = new Set();
const saidAt = {};

/**
 * Light the targets and fill the watch line. The top item pulses when it
 * first appears or when the coach has just spoken about it.
 * @param {ReturnType<typeof watchItems>} items
 * @param {boolean} [coachSpoke]
 * @param {string} [idle] what the line says when nothing needs watching
 * @param {{say: (text: string, kind?: string) => void}} [voice] speaks an item when it first appears
 * @param {{live: object, snap: object}} [now] the readings, for the spoken words
 */
export function showSpotlight(items, coachSpoke = false, idle = 'All clear', voice = null, now = {}) {
  const $ = (id) => document.getElementById(id);
  const t = Date.now();
  for (const i of items) {
    if (shown.has(i.key) || t - (saidAt[i.key] ?? -Infinity) < SAY_AGAIN_MS) continue;
    const words = spokenFor(i, now.live, now.snap);
    if (words && voice) {
      voice.say(words, 'info');
      saidAt[i.key] = t;
    }
  }
  shown = new Set(items.map((i) => i.key));
  for (const id of lit) {
    const el = $(id);
    if (el && !items.some((i) => i.target === id)) delete el.dataset.spot;
  }
  lit = items.map((i) => i.target);
  for (const i of items) {
    const el = $(i.target);
    if (el && el.dataset.spot !== i.tone) el.dataset.spot = i.tone;
  }
  const watch = $('watch');
  if (!watch) return;
  const top = items[0];
  watch.dataset.tone = top ? top.tone : 'ok';
  const text = top ? top.text + (items.length > 1 ? `  +${items.length - 1}` : '') : idle || 'All clear';
  const wt = $('watch-text');
  if (wt && wt.textContent !== text) wt.textContent = text;
  if (top && (top.key !== lastTop || coachSpoke)) {
    flash(watch);
    flash($(top.target));
  }
  lastTop = top?.key ?? null;
}
