/** Riding: the workout last picked on the ride page, on a ride day, or what was ridden today. The ride page opens with it picked. */
import { PLANS, planSec, bandOf } from '../plan.js';
import { profileBars } from '../start-steps.js';
import { listTitle } from '../titles.js';
import { plannedOn, timeOn } from './week.js';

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

export const ride = {
  id: 'ride',
  items({ rides, planKey, coach, week, dow, midnight, nowMs, minuteOf, ahead }) {
    const base = { id: 'ride', icon: 'bike', name: 'Ride' };
    const done = ahead ? [] : (rides ?? []).filter((r) => r.id >= midnight && r.id <= nowMs);
    if (done.length) {
      return [...done].reverse().map((r, i) => ({ ...base, id: i ? `ride-${i + 1}` : 'ride', done: true, when: minuteOf(r.id), min: rodeMinutes(r), sub: r.sum?.plan ?? listTitle(r.sum?.title ?? '') }));
    }
    const planned = plannedOn(week, 'ride', dow);
    if (planned === false || (planned === null && ahead)) return [];
    const when = timeOn(week, 'ride', dow);
    const go = { label: 'Open ride', href: './' };
    if (ahead) return [{ ...base, when, go }];
    const plan = PLANS[planKey] ?? PLANS.steady;
    return [{ ...base, when, min: plan.steps.length ? Math.round(planSec(plan.steps) / 60) : null, sub: plan.name, aim: aimText(plan, coach),
      why: [{ icon: 'bike', text: plan.blurb }], pic: plan.steps.length ? { wide: shapeSvg(plan) } : null, go }];
  },
};
