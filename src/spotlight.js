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
import { bandOf, targetOf } from './plan.js';
import { effortWords } from './instructions.js';

const BALANCE_OFF = 4; // points off 50/50 before balance is worth a look
const CADENCE = { low: 70, high: 115 };
const PEDALING_W = 40;

const NAME = { power: { short: 'Power', long: 'Power meter' }, hr: { short: 'Heart rate', long: 'Heart rate' }, speed: { short: 'Speed sensor', long: 'Speed sensor' } };
const TILE = { power: 'tile-watts', hr: 'tile-hr', speed: 'tile-mph' };

/**
 * What the rider rides to while the coached sensor is gone (held-out ho-08:
 * strap silent, the screen still said "Hold 145-160 bpm"). Power if it is
 * reading: a workout step's own power target (plan.js), or on a steady ride
 * the power of the minute before the strap went quiet, the power that held
 * heart rate where it was. Otherwise effort by feel, with the step's
 * perceived exertion when it has one (Coggan, instructions.js effortWords).
 * A power ride that loses power falls back to feel: heart rate can't steer
 * short efforts (TrainerRoad: 90-120 s to answer an effort).
 * @param {{mode: 'hr'|'power', kind: string, step?: object|null, ftp: number, powerOk?: boolean, recentW?: number|null}} s
 *   kind: the sensor lost; powerOk: a power reading is coming in
 * @returns {{by: 'power'|'feel', screen: string, say: string}|null} null when the lost sensor isn't the coached one
 */
export function fallbackTarget({ mode, kind, step = null, ftp, powerOk = false, recentW = null }) {
  if (kind !== mode || kind === 'speed') return null;
  if (mode === 'hr' && powerOk) {
    if (step && ftp > 0) {
      const [lo, hi] = bandOf(step, 'power', ftp);
      if (step.kind === 'rest') return { by: 'power', screen: `ride under ${hi} W`, say: `Ride under ${hi} watts` };
      return { by: 'power', screen: `ride ${lo}\u2013${hi} W`, say: `Ride ${lo} to ${hi} watts` };
    }
    if (Number.isFinite(recentW) && recentW > 0) {
      const w = Math.round(recentW);
      return { by: 'power', screen: `ride about ${w} W`, say: `Ride about ${w} watts` };
    }
  }
  const feel = step?.kind === 'work' ? effortWords(step) : '';
  if (feel) return { by: 'feel', screen: `feel ${feel}`, say: `Ride by feel, ${feel.replace('\u2013', ' to ')}` };
  return { by: 'feel', screen: 'ride by feel', say: 'Ride by feel' };
}

/**
 * Average power over the minute up to a moment (the strap's last reading),
 * from the ride log's 1 Hz samples; null with no power in it.
 * @param {{t: number, watts?: number|null}[]} samples
 * @param {number} until ms
 * @param {number} [ms]
 */
export function recentWatts(samples, until, ms = 60000) {
  let sum = 0;
  let n = 0;
  for (let i = (samples?.length ?? 0) - 1; i >= 0; i--) {
    const s = samples[i];
    if (s.t > until) continue;
    if (s.t < until - ms) break;
    if (Number.isFinite(s.watts)) {
      sum += s.watts;
      n += 1;
    }
  }
  return n ? sum / n : null;
}

/**
 * What to show and say when a sensor goes quiet or comes back, and what the
 * coach falls back to. Losing the coached sensor stops the band cues (the
 * coach can't judge a band it can't read; coach.js zoneOf(null)), while a
 * workout's steps still change on time, and the rider gets something to ride
 * to (fallbackTarget); losing the other sensor leaves the coaching as it was.
 * Speed falls back to the estimate from power (app.js).
 * @param {'power'|'hr'|'speed'} kind
 * @param {'lost'|'back'} change
 * @param {{mode: 'hr'|'power', planned: boolean, fallback?: ReturnType<typeof fallbackTarget>}} s
 * @returns {{screen: string, say: string|null, kind: string, tone: 'warn'|'bad'}}
 */
export function lossLine(kind, change, { mode, planned, fallback = null }) {
  const n = NAME[kind];
  const coached = kind === mode;
  if (change === 'back') {
    if (kind === 'speed') return { screen: '', say: null, kind: 'warn', tone: 'warn' };
    return { screen: '', say: coached ? `${n.short} back. Coaching resumes.` : `${n.short} back.`, kind: 'warn', tone: 'warn' };
  }
  if (kind === 'speed') return { screen: 'Speed sensor lost: speed estimated from power', say: null, kind: 'warn', tone: 'warn' };
  if (coached) {
    const f = fallback ?? { screen: 'ride by feel', say: 'Ride by feel' };
    return {
      screen: `${n.short} lost: ${f.screen}${planned ? ', steps still on time' : ''}`,
      say: `${n.long} lost. ${planned ? `Steps still change on time; ${f.say[0].toLowerCase()}${f.say.slice(1)}` : f.say} until it's back.`,
      kind: 'step',
      tone: 'bad',
    };
  }
  const other = mode === 'hr' ? 'Heart rate' : 'Power';
  return { screen: `${n.short} lost: ${other.toLowerCase()} coaching carries on`, say: `${n.long} lost. ${other} coaching carries on.`, kind: 'warn', tone: 'warn' };
}

/**
 * Heart rate a steady effort shouldn't reach (held-out ho-11: 186, 98% of
 * max, read "All clear" on a steady power ride). Garmin's zone 5 starts at
 * 90% of max and is "unsustainable for long period of time" (sources.js
 * hr-zones); with a threshold heart rate set, it must also be past Friel's
 * zone 5a (100-102% of threshold, sources.js friel-hr-zones), above the
 * effort you can hold for an hour (threshold-hour), so a steady ride at
 * threshold (Eric's 173-175 on 173) isn't flagged.
 * @param {{hr?: number, lthr?: number}} anchors
 * @returns {number|null} bpm, or null with no max set
 */
export function nearMaxBpm(anchors) {
  const max = anchors?.hr;
  if (!(max > 0)) return null;
  return Math.max(0.9 * max, anchors.lthr > 0 ? 1.02 * anchors.lthr : 0);
}

/**
 * Is the step a steady effort (no plan, or a work block under Coggan's
 * level 5, 106% of FTP: tempo, sweet spot, threshold)? A VO2 interval is
 * meant to reach zone 5, and a rest or cool-down follows a hard effort
 * whose heart rate is still coming down, so neither counts.
 * @param {object|null} step
 */
const steadyStep = (step) => !step || (step.kind === 'work' && targetOf(step, 'power')[0] < 1.06);

/**
 * What to watch right now, most important first. A lost sensor comes first:
 * a band the coach can't read must never read "All clear".
 * @param {{live: object, snap: object, mode: 'hr'|'power', zone: string|null, phase: string,
 *   lost?: string[], planned?: boolean}} s
 * @returns {{key: string, target: string, tone: 'calm'|'warn'|'bad', text: string}[]}
 */
export function watchItems({ live, snap, mode, zone, phase, lost = [], planned = false, anchors = null, step = null, fallback = null }) {
  const items = [];
  const byWeight = [...lost].sort((a, b) => (b === mode) - (a === mode));
  for (const kind of byWeight) {
    const l = lossLine(kind, 'lost', { mode, planned, fallback: kind === mode ? fallback : null });
    items.push({ key: `lost-${kind}`, target: TILE[kind], tone: l.tone, text: l.screen });
  }
  const active = phase !== 'stopped' && phase !== 'ramping';
  const limit = nearMaxBpm(anchors);
  if (active && limit && live.hr > 0 && live.hr >= limit && steadyStep(step)) {
    // whatever is coached: a power band held while heart rate sits near max is no "All clear"
    const hr = Math.round(live.hr);
    const max = Math.round(anchors.hr);
    items.push({ key: 'near-max', target: 'tile-hr', tone: 'bad', text: `Heart rate ${hr}, ${hr > max ? 'over' : 'near'} your max ${max}: ease off` });
  }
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
  // drift is heart rate against power: stale the moment either sensor is lost (ho-08)
  const blind = lost.includes('hr') || lost.includes('power');
  if (!blind && drift !== null && drift !== undefined && drift >= 5) {
    // by heart rate the rider holds heart rate and lets power move, so "same power" isn't true (H11)
    const text = mode === 'hr' ? `Power fading ${drift.toFixed(1)}% at the same heart rate` : `Heart rate drifting ${drift.toFixed(1)}%`;
    items.push({ key: 'drift', target: 'fat-drift', tone: drift >= 10 ? 'bad' : 'warn', text });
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
  if (item.key === 'near-max') {
    // the action first; drink: heart rate rises in step with dehydration (Montain and Coyle 1992, sources.js heat-thirst)
    const m = /^Heart rate (\d+), (over|near) your max (\d+)/.exec(item.text);
    return m ? `Heart rate ${m[1]}, ${m[2]} your max of ${m[3]}. Ease off and drink.` : null;
  }
  if (item.key === 'drift') {
    // say it plainly, with the likely cause and the fix: heart rate control drives the rest (Eric, Dec 19)
    const pct = snap?.driftPct;
    const by = Number.isFinite(pct) ? ` ${Math.round(pct)} percent` : '';
    // against what (metrics.js: second half against first) and the action, as the screen line says
    if (item.text?.startsWith('Power fading')) return `Power down${by} at the same heart rate as the first half of the ride. Likely heat or thirst: drink.`;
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
