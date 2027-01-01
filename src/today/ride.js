/** Riding: today's workout (ride-pick.js), on a ride day, or what was ridden today. The ride page opens with it picked. */
import { PLANS, planSec, bandOf } from '../plan.js';
import { profileBars } from '../start-steps.js';
import { listTitle } from '../titles.js';
import { otherRide } from '../ride-pick.js';
import { barsSvg } from './bars.js';
import { plannedOn, timeOn } from './week.js';

const ENOUGH = 20; // our own: with no planned length, this many minutes today count as today's ride; with one, half of it

/** Minutes of riding in a kept ride, or null when it has none. */
export const rodeMinutes = (r) => Math.round((r?.sum?.moveHours ?? 0) * 60) || null;

/** The workout as its own shape: width is time, height is effort, hard blocks lit. */
export function shapeSvg(plan) {
  const bars = profileBars(plan.steps, 400, 200);
  return `<svg class="td-shape" viewBox="0 0 400 200" preserveAspectRatio="none" role="img" aria-label="${plan.name}, as bars">${bars.map((b) => `<rect data-kind="${b.kind}" x="${(b.x + 1.5).toFixed(1)}" y="${(200 - b.h).toFixed(1)}" width="${Math.max(1, b.w - 3).toFixed(1)}" height="${b.h.toFixed(1)}" rx="${Math.min(5, b.w / 4).toFixed(1)}"/>`).join('')}</svg>`;
}

/** "Aim 190 to 210 W" for the hard blocks, by the number the coach will use; a starting guess says so. */
export function aimText(plan, { mode, anchor, own }) {
  const step = plan.steps.find((s) => s.kind === 'work');
  if (!step || !(anchor > 0)) return '';
  const [lo, hi] = bandOf(step, mode, anchor);
  return `Aim ${lo} to ${hi} ${mode === 'power' ? 'W' : 'bpm'}${own ? '' : ', a starting guess'}`;
}

/** With no workout to draw: how long the last rides were. Tests under five minutes would only flatten it. */
function lastRides(rides) {
  const mins = (rides ?? []).map(rodeMinutes).filter((m) => m >= 5).slice(0, 8).reverse();
  const wide = barsSvg(mins, 'Minutes ridden, your last rides, the newest at the right');
  return wide ? { wide, cap: `Minutes ridden, your last ${mins.length} rides. The latest: ${mins.at(-1)}` } : null;
}

export const ride = {
  id: 'ride',
  items({ rides, pick, coach, week, dow, midnight, nowMs, minuteOf, ahead }) {
    const base = { id: 'ride', icon: 'bike', name: 'Ride' };
    const plan = PLANS[pick.key];
    const min = plan.steps.length ? Math.round(planSec(plan.steps) / 60) : null;
    // A warm-up, a class and a cool-down are three kept rides and one ride today; a short test is kept too, but isn't today's ride
    const rode = ahead ? [] : (rides ?? []).filter((r) => r.id >= midnight && r.id <= nowMs);
    const total = rode.reduce((t, r) => t + (rodeMinutes(r) ?? 0), 0);
    const enough = total >= (min ? min / 2 : ENOUGH);
    const did = total ? [{ ...base, id: enough ? 'ride' : 'ride-done', name: enough ? 'Ride' : 'Short ride', done: true, when: minuteOf(Math.min(...rode.map((r) => r.id))), min: total,
      sub: rode.length > 1 ? `${rode.length} rides` : rode[0].sum?.plan ?? listTitle(rode[0].sum?.title ?? '') }] : [];
    if (enough) return did;
    const planned = plannedOn(week, 'ride', dow);
    if (planned === false || (planned === null && ahead)) return did;
    const when = timeOn(week, 'ride', dow);
    const go = { label: 'Open ride', href: 'ride.html' };
    if (ahead) return [{ ...base, when, go }];
    const open = !plan.steps.length;
    return [...did, { ...base, when, min, sub: pick.why ? `${plan.name}: ${pick.why}` : plan.name, other: pick.why ? otherRide(pick.picked) : null, aim: aimText(plan, coach),
      why: [{ icon: 'bike', text: plan.blurb }], pic: open ? lastRides(rides) : { wide: shapeSvg(plan) }, go }];
  },
};
