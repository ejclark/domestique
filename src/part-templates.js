/**
 * Templates: layouts with open holes, and the bespoke organism that proves
 * the library doesn't cap fidelity.
 *
 * template.view is the rider's own page builder: pick a layout (a variant),
 * drop any molecule or organism into each hole (opts.fill), save it as a
 * view (src/part-picks.js). The holes take any piece whose level the
 * template accepts; the pieces keep their own data contract.
 *
 * cluster.trace wraps the live ride trace (src/trace.js, owned by the live
 * ride stream) as one organism: a high-fidelity picture that weaves power,
 * heart rate, cadence and the plan together, drawn whole. It obeys the
 * same contract as any part (declared reads, every state, words), and
 * nothing about it is slots. Contract and levels: src/parts.js.
 */
import { GAUGE_STATES } from './part-gauges.js';
import { traceSvg } from './trace.js';
import { curveFromRides, chaseRecord, recentRecords, recentRecordSecs, powerCurveHtml } from './power-curve.js';

const hole = (ctx, id, opts) => (id ? ctx.slot(id, opts) : '<div class="pt-hole">Empty: pick a part for this space</div>');
const page = (variant, body) => `<div class="pt-screen pt-view pt-view-${variant}" data-part="template.view">${body}</div>`; // pt-view-*: a bare pt-grid or pt-bento here would pick up the inner grid's rules

const view = {
  id: 'template.view', level: 'template', line: 'base', fidelity: 'draft', title: 'Your view', question: 'What do I want to see, my way?',
  reads: [], holes: 4, accepts: ['molecule', 'organism'], default: 'hero', states: GAUGE_STATES,
  demo: ['gauge.power', 'gauge.hr', 'gauge.cadence', 'cluster.recovery-today'],
  /** Each layout's space sizes, in order: what fits where (src/parts.js sizesOf). */
  sizes: { hero: ['wide', 'small', 'small', 'wide'], bento: ['small', 'small', 'small', 'wide'], stack: ['wide', 'wide', 'wide', 'wide'], grid: ['small', 'small', 'small', 'small'] },
  variants: {
    hero: {
      label: 'One big, then pairs',
      render: (d, ctx, { fill = view.demo } = {}) => page('hero', `${hole(ctx, fill[0])}<div class="pt-pair">${hole(ctx, fill[1], { size: 'small' })}${hole(ctx, fill[2], { size: 'small' })}</div>${hole(ctx, fill[3])}`),
    },
    stack: {
      label: 'Stack, full width',
      render: (d, ctx, { fill = view.demo } = {}) => page('stack', fill.map((id) => hole(ctx, id)).join('')),
    },
    bento: {
      label: 'Bento: tall, two small, wide',
      render: (d, ctx, { fill = ['gauge.power', 'gauge.hr', 'gauge.cadence', 'cluster.recovery-today'] } = {}) => page('bento', `<div class="pt-bento">${hole(ctx, fill[0])}${hole(ctx, fill[1], { size: 'small' })}${hole(ctx, fill[2], { size: 'small' })}${hole(ctx, fill[3])}</div>`),
    },
    grid: {
      label: 'Grid of tiles',
      render: (d, ctx, { fill = ['gauge.power', 'gauge.hr', 'gauge.cadence', 'gauge.sleep'] } = {}) => page('grid', `<div class="pt-grid pt-grid4">${fill.map((id) => hole(ctx, id, { size: 'small' })).join('')}</div>`),
    },
  },
};

const trace = {
  id: 'cluster.trace', level: 'organism', line: 'ride', fidelity: 'bespoke', title: 'Live trace', question: 'Where have I been, where am I, and what is coming next?',
  reads: ['live.power', 'live.hr', 'live.cadence', 'live.history', 'plan.ahead', 'rider.ftp', 'rider.maxHr', 'coach.lead', 'time.now'], default: 'trace', states: GAUGE_STATES,
  variants: {
    trace: {
      label: 'Drawn whole',
      render: (d) => {
        const live = { watts: d.live.power, hr: d.live.hr, rpm: d.live.cadence };
        const lost = [['power', 'watts'], ['hr', 'hr'], ['rpm', 'rpm']].filter(([, k]) => live[k] == null).map(([m]) => m);
        const { svg } = traceSvg({ live, history: d.live.history ?? [], now: d.time.now, ftp: d.rider.ftp, maxHr: d.rider.maxHr, ahead: d.plan.ahead ?? {}, lead: d.coach.lead ?? 'power', lost });
        return `<section class="pt-cluster pt-bespoke" data-part="cluster.trace" data-line="ride"><div class="pt-trace">${svg}</div></section>`;
      },
    },
  },
};

const curve = {
  id: 'cluster.power-curve', level: 'organism', line: 'ride', fidelity: 'bespoke', title: 'Your power curve', question: 'Am I getting stronger, which records are new, and which is in reach?',
  reads: ['bests.rides', 'bests.saved', 'time.now'], default: 'page', states: ['on', 'under', 'missing'],
  variants: {
    page: {
      label: 'Drawn whole',
      render: (d) => {
        const rides = d.bests.rides ?? [];
        const now = d.time.now;
        const c = curveFromRides(rides, d.bests.saved ?? {});
        const newest = [...rides].sort((a, b) => b.at - a.at)[0];
        const html = powerCurveHtml({ curve: c, last: newest?.bests ?? [], lastAt: newest?.at ?? null, chase: chaseRecord(c, rides, now), records: recentRecords(rides, now), recordSecs: recentRecordSecs(rides, now), timeZone: 'UTC' });
        return `<section class="pt-cluster pt-bespoke" data-part="cluster.power-curve" data-line="ride"><h3 class="pt-title">Your power curve</h3>${html || '<p class="pt-note">Your best power for each length, from 10 seconds to an hour, builds here from your rides.</p>'}</section>`;
      },
    },
  },
};

/** @type {Record<string, object>} */
export const TEMPLATES = { [view.id]: view };
/** @type {Record<string, object>} */
export const BESPOKE = { [trace.id]: trace, [curve.id]: curve };
