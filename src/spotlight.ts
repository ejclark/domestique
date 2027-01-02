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

import { flash } from './fx.ts';
import type { Kind } from './director.ts';
import { bandOf } from './plan.ts';
import { feelCue, HR_SHORT_SEC } from './instructions.ts';
import { hotHeart, hotLine, effortKind, easeTarget } from './heart-guard.ts';
import { driftLine, DRIFT_ACT } from './zone-style.ts';
import type { Fallback } from './instructions.ts';
import type { Step } from './plan.ts';


const BALANCE_OFF = 4; // points off 50/50 before balance is worth a look
/** A thing to watch on the ride, where it shows, and what is said of it. act: it asks something of him; urgent: now; high: far over; again: the words when it still stands. */
export type Item = {key: string, target: string, tone: 'calm'|'warn'|'bad', text: string, say?: string, act?: boolean, urgent?: boolean, high?: boolean, again?: string};

const CADENCE = { low: 70, high: 115 };
const PEDALING_W = 40;

const NAME = { power: { short: 'Power', signal: 'power' }, hr: { short: 'Heart rate', signal: 'heart rate' }, speed: { short: 'Speed sensor', signal: 'speed' } };
const TILE = { power: 'tile-watts', hr: 'tile-hr', speed: 'tile-mph' };

/** What the rider rides by, in words. */
const BY = { power: 'power', hr: 'heart rate', feel: 'feel' };

/**
 * What the rider rides to while the coached sensor is gone (held-out ho-08:
 * strap silent, the screen still said "Hold 145-160 bpm"; ho-09: power
 * silent mid-interval, the heart-rate row still said "follow power").
 * Heart-rate ride: power if it is reading, a workout step's own power
 * target (plan.ts), or on a steady ride the power of the minute before the
 * strap went quiet, the power that held heart rate where it was. Power
 * ride: heart rate on a steady effort of 4 minutes or more (the heart rate
 * of the minute before power went quiet), since heart rate settles in 3 to
 * 4 minutes (sources.ts hr-at-power) but takes 90-120 s to answer a short
 * effort (TrainerRoad). Otherwise effort by feel: the step's perceived
 * exertion out of 10 (instructions.ts feelCue), a rest "spin easy",
 * a free ride "same effort as before".
 * @param s kind: the sensor lost; powerOk/hrOk: that sensor is
 *   reading; anchors: max and threshold heart rate, so a heart rate near max is never the one to hold (heart-guard.ts)
 * @returns
 *   null when the lost sensor isn't the coached one; detail is the short target ("about 128 W")
 */
export function fallbackTarget({ mode, kind, step = null, ftp, powerOk = false, recentW = null, hrOk = false, recentHr = null, anchors = null }: {mode: 'hr'|'power'|'speed', kind: string, step?: Partial<Step>|null, ftp: number, powerOk?: boolean, recentW?: number|null,   hrOk?: boolean, recentHr?: number|null, anchors?: Loose|null}): Fallback|null {
  if (kind !== mode || kind === 'speed') return null;
  const verb = mode === 'power' ? 'keep the effort by' : 'ride by';
  const make = (by, detail, said) => ({ by, detail, screen: `${verb} ${BY[by]}, ${detail}`, say: `Go by ${BY[by]}: ${said}` });
  if (mode === 'hr' && powerOk) {
    if (step && ftp > 0) {
      const [lo, hi] = bandOf(step, 'power', ftp);
      if (step.kind === 'rest') return make('power', `under ${hi} W`, `under ${hi} watts`);
      return make('power', `${lo}\u2013${hi} W`, `${lo} to ${hi} watts`);
    }
    if (Number.isFinite(recentW) && recentW > 0) {
      const w = Math.round(recentW);
      return make('power', `about ${w} W`, `about ${w} watts`);
    }
  }
  const long = !step || step.kind !== 'work' || step.sec >= HR_SHORT_SEC;
  const hot = hotHeart({ hr: recentHr, anchors, effort: effortKind(step), step });
  const cool = !hot; // a heart rate near max is no target to hold
  // power lost with heart rate near max on a steady effort: near max wins, so the by-feel target is the
  // easy one it asks for, never the step's own effort beside an ease-off line (F-36)
  if (mode === 'power' && hot?.kind === 'ease') {
    const e = easeTarget();
    return { ...make('feel', e.effort, `${e.say.replace(/^ease to /, '')}, heart rate is near max`), easy: e.short };
  }
  if (mode === 'power' && hrOk && Number.isFinite(recentHr) && recentHr > 0 && cool && effortKind(step) === 'steady' && long) {
    const b = Math.round(recentHr);
    return make('hr', `about ${b} bpm`, `about ${b} beats`);
  }
  if (step?.kind === 'rest' || step?.kind === 'cooldown') return make('feel', 'spin easy', 'spin easy');
  const feel = step ? feelCue(step) : '';
  if (feel) return make('feel', feel, feel.replace('\u2013', ' to ').replace(' of 10 (10 = all out)', ' out of 10'));
  return make('feel', 'same effort as before', 'the same effort as the last few minutes');
}

/**
 * Average of one reading over the minute up to a moment (the sensor's last
 * reading), from the ride log's 1 Hz samples; null with none in it.
 * @param until ms
 */
export function recentAvg(samples: {t: number}[], until: number, ms: number = 60000, field: 'watts'|'hr' = 'watts') {
  let sum = 0;
  let n = 0;
  for (let i = (samples?.length ?? 0) - 1; i >= 0; i--) {
    const s = samples[i];
    if (s.t > until) continue;
    if (s.t < until - ms) break;
    if (Number.isFinite(s[field]) && s[field] > 0) {
      sum += s[field];
      n += 1;
    }
  }
  return n ? sum / n : null;
}

/** Average power over the minute up to a moment; null with no power in it. @see recentAvg */
export const recentWatts = (samples, until, ms = 60000) => recentAvg(samples, until, ms, 'watts');

/**
 * What to show and say when a sensor goes quiet or comes back, and what the
 * coach falls back to. Losing the coached sensor stops the band cues (the
 * coach can't judge a band it can't read; coach.ts zoneOf(null)), while a
 * workout's steps still change on time, and the rider gets something to ride
 * to (fallbackTarget); losing the other sensor leaves the coaching as it
 * was, and one plain line says so (held-out ho-10). "Signal" is the word
 * the rider already meets for a partner's lost link (riders-draw.ts).
 * Speed falls back to the estimate from power (app.ts).
 * @param s
 *   target: the interval's own target in words (workout.ts target), said again as the coached sensor is back: what he rode by until then was another
 *   reads: the strap still sends this, too low to believe (strap-check.ts), so the line names it, not a lost signal
 * @returns
 *   act: the rider must change what they ride by now (shown even in Focus, output.css)
 */
export function lossLine(kind: string, change: 'lost'|'back', { mode, planned, fallback = null, reads = null, target = '' }: {mode: 'hr'|'power', planned: boolean, fallback?: ReturnType<typeof fallbackTarget>, reads?: number|null, target?: string}): {screen: string, say: string|null, kind: Kind, tone: 'warn'|'bad', act?: boolean} {
  const n = NAME[kind];
  const coached = kind === mode;
  const wrong = reads === null ? null : { screen: `Heart rate ${reads} looks wrong`, say: `Your strap says ${reads}, too low for this effort.` };
  if (change === 'back') {
    if (kind === 'speed') return { screen: '', say: null, kind: 'warn', tone: 'warn' };
    // the step's own target counts again, and he was last told to ride by another: that has to reach him, so it waits its turn as a step does
    if (coached && planned && target) return { screen: '', say: `${n.short} back: ${target}.`, kind: 'step', tone: 'warn' };
    return { screen: '', say: `${n.short} back.`, kind: 'warn', tone: 'warn' };
  }
  if (kind === 'speed') return { screen: 'Speed sensor lost: speed estimated from power', say: null, kind: 'warn', tone: 'warn' };
  if (coached) {
    const f = fallback ?? fallbackTarget({ mode, kind, ftp: 0 });
    return {
      screen: `${wrong?.screen ?? `No ${n.signal} signal`}: ${f.screen}`,
      say: `${wrong?.say ?? `Keep riding, ${n.signal} lost.`} ${f.say}.${wrong ? ' Check the strap.' : ''}`,
      kind: 'step',
      tone: 'warn', // amber: act now (brand), not the red of "over your band"
      act: true,
    };
  }
  const other = mode === 'hr' ? 'Heart rate' : 'Power';
  if (wrong) return { screen: `${wrong.screen}: ${other.toLowerCase()} still leads, ride on`, say: `${wrong.say} ${other} still leads; check the strap.`, kind: 'warn', tone: 'warn' };
  return { screen: `No ${n.signal} signal: ${other.toLowerCase()} still leads, ride on`, say: `${n.short} lost. Keep riding.`, kind: 'warn', tone: 'warn' };
}

/**
 * What to watch right now, most important first. A lost sensor comes first:
 * a band the coach can't read must never read "All clear".
 * @param s
 *   anchors: max, threshold heart rate and FTP; step: the workout step now (null on a free ride);
 *   held: coach.hot, the coach's near-max judgment (heart-guard.ts hotHeart's `was`), so near max lets go
 *   on the same second here as in the coach; effort: coach.effortNow, the effort near max is judged by (the
 *   step's kind, or a free ride's surge), so the watch line and the coach call it the same
 *   asked: coach.asked, the top of the band the rider set themselves
 *   hrReads: what a doubted strap says (strap-check.ts), or null
 * @returns
 *   act: an act-now line (amber), kept in view even in Focus (output.css)
 */
export function watchItems({ live, snap, mode, zone, phase, lost = [], planned = false, anchors = null, step = null, fallback = null, held = null, effort = effortKind(step), hrReads = null, asked = null }: {live: Loose, snap: Loose, mode: 'hr'|'power', zone: string|null, phase: string,   lost?: string[], planned?: boolean, anchors?: Loose|null, step?: Partial<Step>|null, fallback?: ReturnType<typeof fallbackTarget>; held?: any; effort?: any; hrReads?: any; asked?: any }): Item[] {
  const items = [];
  const active = phase !== 'stopped' && phase !== 'ramping';
  // heart rate near max, whatever is coached (heart-guard.ts): ease off on a steady effort, to a number
  // (easy power, or easy by feel with no power reading), expected in a hard interval, coming down in a
  // rest; never "All clear"
  // held: the coach's near-max judgment this second (coach.hot), so the watch line lets go when the coach does (P-192)
  // effort: coach.effortNow, which reads a free ride's own surge as a hard effort (heart-guard.ts freeEffort, P-209)
  const hot = active ? hotHeart({ hr: live.hr, anchors, effort, watts: lost.includes('power') ? null : live.watts, step, was: held, free: !step, asked }) : null;
  const byWeight = [...lost].sort((a, b) => Number(b === mode) - Number(a === mode));
  for (const kind of byWeight) {
    // the coached sensor lost with heart rate near max: one instruction, the near-max line's easy spin, not
    // a by-feel effort beside it (F-36); the row and the blinking dot still say the signal is gone
    if (kind === mode && hot?.kind === 'ease') continue;
    const l = lossLine(kind, 'lost', { mode, planned, fallback: kind === mode ? fallback : null, reads: kind === 'hr' ? hrReads : null });
    items.push({ key: `lost-${kind}`, target: TILE[kind], tone: l.tone, text: l.screen, ...(l.act ? { act: true } : {}) });
  }
  if (hot) {
    const h = hotLine(hot);
    items.push({ key: 'near-max', target: 'tile-hr', tone: h.tone, text: h.text, say: h.say, ...(h.act ? { act: true, urgent: h.urgent, again: h.again, high: hot.hr >= VERY_HIGH * hot.max } : {}) });
  }
  if (active && zone === 'settling') {
    // heart rate following a new target: the rider has done their part
    items.push({ key: 'band', target: 'tile-hr', tone: 'calm', text: 'Heart rate catching up to the new target' });
  }
  // "under your band" under a heart rate near max on a steady effort would ask for more: the ease-off line stands alone
  if (active && (zone === 'below' || zone === 'above') && !(hot?.kind === 'ease' && mode === 'power' && zone === 'below')) {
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
  if (!blind && drift !== null && drift !== undefined && drift >= DRIFT_ACT) {
    // one drift, said one way everywhere: the Check line is Focus's drift line word for word (F-64: "power
    // fading at the same heart rate" beside "heart rate +N% at the same power" read as a contradiction).
    // Drift is heart rate per watt, second half against first, so "heart rate up at the same power" holds in
    // both modes; driftWhy (a tap away on Focus) says what it means and that drinking slows it
    const text = driftLine(drift);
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
 * */
export function spokenFor(item: Partial<Item>, live: Loose, snap: Loose): string|null {
  // heart-guard.ts hotLine, the action first; a calm one (a hard interval, a rest) stays on screen only: the
  // voice is busy with the steps there, and nothing needs doing
  if (item.key === 'near-max') return item.act ? item.say ?? null : null;
  if (item.key === 'drift') {
    // say it plainly, with the likely cause and the fix: heart rate control drives the rest (Eric, Dec 19)
    const pct = snap?.driftPct;
    const by = Number.isFinite(pct) ? ` ${Math.round(pct)} percent` : '';
    // against what (metrics.ts: second half against first) and the action, as the screen line says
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
/**
 * An urgent act-now line (heart rate near max, the rider not yet eased) comes back this soon while it
 * stands, so the screen never says ease off over half a minute of silence (F-49: blind riders read a 45 s
 * gap as the coach having nothing to say; sweaty-hand S5, an urgent change is spoken). Once heart rate
 * is falling (URGENT_FALL_BPM under where it was when last said) or power is at the easy number, the
 * rider is doing it and the gap goes back to SAY_AGAIN_MS: a reminder, not a nag.
 */
export const URGENT_AGAIN_MS = 30000;
const URGENT_FALL_BPM = 3;
/**
 * Said this often and still not acted on, a rider under 95% of max has heard it and chosen to be there (an hour
 * at threshold can be the plan): it comes back after 2 minutes, then every 5, while the screen keeps
 * saying it. At every 30 s a 30-minute ride held 45 of them (rehearsal, Dec 22). From 95% up it stays at 30 s (F-49).
 * Design choices, not sourced numbers. A new spell starts from the top.
 */
const VERY_HIGH = 0.95;
const HEARD = 3;
const HEARD_GAPS_MS = [120000, 300000];
/** Off the screen this long, near max is a new spell and not the same one wobbling at the line. */
const NEW_SPELL_MS = 360000;
/** A line the voice held back is tried again after this: a warning needs 8 s since the last line (director.ts). */
const RETRY_MS = 10000;

/**
 * Say what the spotlight has this second: each item when it first appears
 * (not again for a few minutes), and an act-now line near max again every
 * few minutes while it stands, so an hour near max isn't one line at minute
 * one (held-out ho-11). An act-now line goes as a warning, so a routine
 * line doesn't hold it back, and counts as said only once it was spoken
 * (LESSONS: commit state only after the side effect succeeds), so a dropped
 * one is tried again 10 s later.
 * @param mem updated here
 * @param t ms
 * @param say true when it was spoken
 * @returns the words spoken
 */
export function spotlightSpeech(items: ReturnType<typeof watchItems>, mem: {shown: Set<string>, saidAt: Record<string, number>, triedAt: Record<string, number>, hrAt?: Record<string, number>, times?: Record<string, number>}, t: number, live: Loose|null, snap: Loose|null, say: (words: string, kind: 'warn'|'info') => boolean): string[] {
  const out = [];
  mem.hrAt ??= {};
  mem.times ??= {};
  for (const i of items) {
    const standing = mem.shown.has(i.key);
    // urgent and not easing: heart rate no lower than when it was last said
    const easing = Number.isFinite(live?.hr) && live.hr <= (mem.hrAt[i.key] ?? Infinity) - URGENT_FALL_BPM;
    const n = t - (mem.saidAt[i.key] ?? -Infinity) > NEW_SPELL_MS ? 0 : mem.times[i.key] ?? 0;
    const heard = i.urgent && !i.high && n >= HEARD ? HEARD_GAPS_MS[Math.min(n - HEARD, HEARD_GAPS_MS.length - 1)] : 0;
    const gap = heard || (i.urgent && standing && !easing ? URGENT_AGAIN_MS : SAY_AGAIN_MS);
    const again = t - (mem.saidAt[i.key] ?? -Infinity) >= gap;
    const repeat = i.key === 'near-max' && i.act;
    if (!again || (standing && !repeat) || t - (mem.triedAt[i.key] ?? -Infinity) < RETRY_MS) continue;
    // a repeat while the line has stood all along is the short form; a fresh one says it whole
    const words = standing && i.again ? i.again : spokenFor(i, live, snap);
    if (words) mem.triedAt[i.key] = t;
    if (words && say(words, i.act ? 'warn' : 'info')) {
      out.push(words);
      mem.saidAt[i.key] = t;
      mem.times[i.key] = n + 1;
      if (Number.isFinite(live?.hr)) mem.hrAt[i.key] = live.hr;
    }
  }
  mem.shown = new Set(items.filter((i) => !i.act || mem.saidAt[i.key] !== undefined).map((i) => i.key));
  return out;
}

/** A fresh memory for spotlightSpeech. */
export const speechMemory = (): Parameters<typeof spotlightSpeech>[1] => ({ shown: new Set(), saidAt: {}, triedAt: {}, hrAt: {}, times: {} });

/**
 * The status line's words: the top item whole, then any others by name
 * (heuristic review H26: a bare "+1" told the rider there was more without
 * saying what). Each other item is named by its words before a colon, first
 * letter lowered: "Heart rate over your band · also drink" (the drift line, "Drink: heart rate +6% at the same power").
 * @param idle what the line says when nothing needs watching
 */
export function watchText(items: Partial<Item>[], idle: string = 'All clear') {
  if (!items.length) return idle || 'All clear';
  const name = (i) => {
    const t = i.text.split(':')[0];
    return t[0].toLowerCase() + t.slice(1);
  };
  const rest = items.slice(1).map(name);
  const also = rest.length < 2 ? rest.join('') : `${rest.slice(0, -1).join(', ')} and ${rest[rest.length - 1]}`;
  return items[0].text + (also ? ` \u00b7 also ${also}` : '');
}

let lit = [];
let lastTop = null;
const mem = speechMemory();

/**
 * Light the targets and fill the watch line. The top item pulses when it
 * first appears or when the coach has just spoken about it.
 * @param idle what the line says when nothing needs watching
 * @param voice speaks an item when it first appears
 * @param now the readings, for the spoken words
 */
export function showSpotlight(items: ReturnType<typeof watchItems>, coachSpoke: boolean = false, idle: string = 'All clear', voice: {say?: (text: string, kind?: string) => void} = null, now: {live?: Loose, snap?: Loose} = {}) {
  const $ = (id) => document.getElementById(id);
  spotlightSpeech(items, mem, Date.now(), now.live, now.snap, (words, kind) => Boolean(voice?.say(words, kind)));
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
  watch.dataset.act = String(Boolean(top?.act));
  const text = watchText(items, idle);
  const wt = $('watch-text');
  if (wt && wt.textContent !== text) wt.textContent = text;
  if (top && (top.key !== lastTop || coachSpoke)) {
    flash(watch);
    flash($(top.target));
  }
  lastTop = top?.key ?? null;
}
