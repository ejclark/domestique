/**
 * Clusters and screens: gauges grouped for one subsystem, and clusters
 * assembled into pages. A cluster names its gauges as slots and draws them
 * through ctx.slot, so it never knows which gauge variant the rider picked;
 * swapping a bar for a dial changes every cluster and screen that uses it.
 * Contract and levels: src/parts.js.
 */
import { esc, fmt } from './part-atoms.js';
import { GAUGE_STATES } from './part-gauges.js';

/** Short label for a curve length in seconds. */
export const lengthLabel = (sec) => (sec < 60 ? `${sec} s` : sec < 3600 ? `${sec / 60} min` : '1 h');

/**
 * Per length: best ever, best in the last 6 weeks, and the gap between.
 * @param {{sec: number, w: number}[]} curve @param {{sec: number, w: number}[]} recent
 */
export function bestsRows(curve = [], recent = []) {
  return (curve ?? []).map(({ sec, w }) => {
    const r = (recent ?? []).find((x) => x.sec === sec)?.w ?? null;
    return { sec, best: w, recent: r, gap: Number.isFinite(r) ? w - r : null };
  });
}

/** The length where the last 6 weeks came closest to the best, or null. */
export function closest(rows) {
  const c = rows.filter((r) => Number.isFinite(r.gap)).sort((a, b) => a.gap - b.gap)[0];
  return c ?? null;
}

/** Product line of each organism and page, filled once the pieces exist below. */
const LINE_OF = {};
const section = (id, variant, title, body, extra = '') => `<section class="pt-cluster pt-c-${variant}" data-part="${id}" data-line="${LINE_OF[id] ?? 'ride'}">${title ? `<h3 class="pt-title">${title}${extra}</h3>` : ''}${body}</section>`;
const pair = (a, b) => `<div class="pt-pair">${a}${b}</div>`;

/** The coached metric's gauge first, then the other. */
const order = (lead) => (lead === 'hr' ? ['gauge.hr', 'gauge.power'] : ['gauge.power', 'gauge.hr']);

const effortNow = {
  id: 'cluster.effort-now', level: 'organism', fidelity: 'standard', line: 'ride', title: 'Effort right now', question: 'What should I do with my legs this second?',
  reads: ['coach.lead'], slots: ['gauge.power', 'gauge.hr', 'gauge.cadence'], default: 'hero', states: GAUGE_STATES,
  variants: {
    hero: {
      label: 'Coached metric big',
      render: (d, ctx) => {
        const [lead, other] = order(d.coach.lead);
        return section(effortNow.id, 'hero', '', `${ctx.slot(lead)}${pair(ctx.slot(other, { size: 'small' }), ctx.slot('gauge.cadence', { size: 'small' }))}`);
      },
    },
    stack: {
      label: 'All the same size',
      render: (d, ctx) => section(effortNow.id, 'stack', '', [...order(d.coach.lead), 'gauge.cadence'].map((id) => ctx.slot(id)).join('')),
    },
    grid: {
      label: 'Compact grid',
      render: (d, ctx) => section(effortNow.id, 'grid', '', `<div class="pt-grid">${[...order(d.coach.lead), 'gauge.cadence'].map((id) => ctx.slot(id, { size: 'small' })).join('')}</div>`),
    },
  },
};

/** The day's suggestion as a big state word; with no normal range yet, says what's missing. */
const verdictLine = (d, ctx) => `<p class="pt-verdict">${d.recovery.verdict ? ctx.atom('atom.state', d.recovery.verdict) : '<span class="pt-note">No suggestion yet: Domestique is still learning your normal HRV range.</span>'}</p>`;

const recoveryToday = {
  id: 'cluster.recovery-today', level: 'organism', fidelity: 'draft', line: 'recovery', title: 'Recovery today', question: 'Is my body ready for a hard day?',
  reads: ['recovery.source', 'recovery.verdict'], slots: ['gauge.hrv', 'gauge.resting-hr', 'gauge.sleep'], default: 'tiles', states: GAUGE_STATES,
  variants: {
    tiles: {
      label: 'Tiles',
      render: (d, ctx) => section(recoveryToday.id, 'tiles', 'Recovery today', `${verdictLine(d, ctx)}<div class="pt-grid">${recoveryToday.slots.map((id) => ctx.slot(id, { size: 'small' })).join('')}</div>`, ` ${ctx.atom('atom.source', { name: d.recovery.source })}`),
    },
    stack: {
      label: 'Full rows',
      render: (d, ctx) => section(recoveryToday.id, 'stack', 'Recovery today', verdictLine(d, ctx) + recoveryToday.slots.map((id) => ctx.slot(id)).join(''), ` ${ctx.atom('atom.source', { name: d.recovery.source })}`),
    },
  },
};

/** Best ever (bright) and last 6 weeks (faint) by length, on a log time axis. Not dashed: the app's own curve (power-curve.js) uses dashed for the last ride. */
function curveSvg(rows) {
  const W = 300;
  const H = 120;
  const pad = { l: 34, r: 8, t: 10, b: 22 };
  const secs = rows.map((r) => r.sec);
  const lx = (s) => Math.log(s);
  const [x0, x1] = [lx(Math.min(...secs)), lx(Math.max(...secs))];
  const top = Math.max(...rows.map((r) => r.best)) * 1.05;
  const vals = rows.flatMap((r) => [r.best, r.recent]).filter(Number.isFinite);
  const floor = Math.min(...vals) * 0.85; // a zero floor flattens the long lengths where records are won
  const x = (s) => (pad.l + ((lx(s) - x0) / (x1 - x0 || 1)) * (W - pad.l - pad.r)).toFixed(1);
  const y = (w) => (H - pad.b - ((w - floor) / (top - floor)) * (H - pad.t - pad.b)).toFixed(1);
  const line = (key, cls) => `<polyline class="${cls}" points="${rows.filter((r) => Number.isFinite(r[key])).map((r) => `${x(r.sec)},${y(r[key])}`).join(' ')}"/>`;
  const ticks = rows.map((r) => `<text class="pt-tick" x="${x(r.sec)}" y="${H - 6}" text-anchor="middle">${lengthLabel(r.sec)}</text>`).join('');
  return `<svg class="pt-svg pt-curve" viewBox="0 0 ${W} ${H}" aria-hidden="true"><line class="pt-axis" x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}"/>${line('best', 'pt-best')}${line('recent', 'pt-recent')}<text class="pt-tick" x="2" y="${pad.t + 8}">${fmt(Math.round(top))} W</text><text class="pt-tick" x="2" y="${H - pad.b - 2}">${fmt(Math.round(floor))} W</text>${ticks}</svg>`;
}

const chaseLine = (rows) => {
  const c = closest(rows);
  if (!c) return '<p class="pt-note">No rides with power in the last 6 weeks.</p>';
  return c.gap <= 0 ? `<p class="pt-note">New best at ${lengthLabel(c.sec)}: ${fmt(c.recent)} W.</p>` : `<p class="pt-note">Closest to a record: ${lengthLabel(c.sec)}, ${fmt(c.gap)} W short of your ${fmt(c.best)} W.</p>`;
};

const bests = {
  id: 'cluster.bests', level: 'organism', fidelity: 'draft', line: 'ride', title: 'Best power', question: 'Am I getting stronger, and which record is in reach?',
  reads: ['bests.curve', 'bests.recent'], default: 'curve', states: ['on', 'under', 'missing'],
  variants: {
    curve: {
      label: 'Curve',
      render: (d) => {
        const rows = bestsRows(d.bests.curve, d.bests.recent);
        if (!rows.length) return section(bests.id, 'curve', 'Best power', '<p class="pt-note">Your best power for each length builds here from your rides.</p>');
        return section(bests.id, 'curve', 'Best power', `${curveSvg(rows)}<p class="pt-key"><span class="pt-k-best">bright line: best ever</span> · <span class="pt-k-recent">faint line: last 6 weeks</span></p>${chaseLine(rows)}`);
      },
    },
    share: {
      label: 'Share of best',
      render: (d) => {
        const rows = bestsRows(d.bests.curve, d.bests.recent);
        if (!rows.length) return section(bests.id, 'share', 'Best power', '<p class="pt-note">Your best power for each length builds here from your rides.</p>');
        const c = closest(rows);
        const line = (r) => {
          const pct = Number.isFinite(r.recent) ? Math.round((r.recent / r.best) * 100) : null;
          const w = Number.isFinite(pct) ? Math.min(100, pct) * 2.96 : 0;
          return `<div class="pt-share${c && r.sec === c.sec ? ' pt-chase' : ''}"><span class="pt-head"><span class="pt-name">${lengthLabel(r.sec)}</span><span class="pt-zone">${Number.isFinite(pct) ? `${pct}% of your best` : 'no ride in 6 weeks'}</span></span><svg class="pt-svg" viewBox="0 0 300 12" aria-hidden="true"><rect class="pt-track" x="2" y="2" width="296" height="8" rx="4"/><rect class="pt-fill" x="2" y="2" width="${w.toFixed(1)}" height="8" rx="4"/></svg></div>`;
        };
        return section(bests.id, 'share', 'Best power, last 6 weeks', `${rows.map(line).join('')}${chaseLine(rows)}`);
      },
    },
    table: {
      label: 'Table',
      render: (d) => {
        const rows = bestsRows(d.bests.curve, d.bests.recent);
        if (!rows.length) return section(bests.id, 'table', 'Best power', '<p class="pt-note">Your best power for each length builds here from your rides.</p>');
        const tr = rows.map((r) => `<tr><th>${lengthLabel(r.sec)}</th><td>${fmt(r.best)} W</td><td>${fmt(r.recent)} W</td><td>${Number.isFinite(r.gap) ? (r.gap > 0 ? `${fmt(r.gap)} W short` : 'record') : '–'}</td></tr>`).join('');
        return section(bests.id, 'table', 'Best power', `<table class="pt-table"><thead><tr><th>Length</th><th>Best</th><th>6 weeks</th><th>Gap</th></tr></thead><tbody>${tr}</tbody></table>${chaseLine(rows)}`);
      },
    },
  },
};

const liftLine = (d) => {
  const [n, of] = d.strength.set ?? [];
  return `<p class="pt-lift"><b>${esc(d.strength.lift ?? 'No lift')}</b><span>${Number.isFinite(n) ? `set ${n} of ${of}` : ''}${Number.isFinite(d.strength.load) ? ` · ${fmt(d.strength.load)} lb` : ''}</span></p>`;
};

const strengthSet = {
  id: 'cluster.strength-set', level: 'organism', fidelity: 'draft', line: 'strength', title: 'This set', question: 'What am I lifting, and when do I go again?',
  reads: ['strength.lift', 'strength.set', 'strength.load'], slots: ['gauge.reps', 'gauge.rest'], default: 'hero', states: GAUGE_STATES,
  variants: {
    hero: { label: 'Lift big', render: (d, ctx) => section(strengthSet.id, 'hero', '', `${liftLine(d)}${pair(ctx.slot('gauge.reps', { size: 'small' }), ctx.slot('gauge.rest', { size: 'small' }))}`) },
    stack: { label: 'Full rows', render: (d, ctx) => section(strengthSet.id, 'stack', '', `${liftLine(d)}${ctx.slot('gauge.reps')}${ctx.slot('gauge.rest')}`) },
  },
};

const fuelToday = {
  id: 'cluster.fuel-today', level: 'organism', fidelity: 'draft', line: 'fuel', title: 'Fuel today', question: 'Am I eating for today\u2019s goal?',
  reads: [], slots: ['gauge.protein', 'gauge.kcal'], default: 'tiles', states: GAUGE_STATES,
  variants: {
    tiles: { label: 'Tiles', render: (d, ctx) => section(fuelToday.id, 'tiles', 'Fuel today', pair(ctx.slot('gauge.protein', { size: 'small' }), ctx.slot('gauge.kcal', { size: 'small' }))) },
    stack: { label: 'Full rows', render: (d, ctx) => section(fuelToday.id, 'stack', 'Fuel today', `${ctx.slot('gauge.protein')}${ctx.slot('gauge.kcal')}`) },
  },
};

const tile = (label, value, unit) => `<div class="pt-tile"><span class="pt-name">${label}</span><span class="pt-number pt-small" data-m="plain"><b>${fmt(value)}</b><small>${unit}</small></span></div>`;

const ship = {
  id: 'cluster.ship', level: 'organism', fidelity: 'draft', line: 'team', title: 'How we ship', question: 'Is the team shipping fast and safely?',
  reads: ['ship.perHour', 'ship.redMin', 'ship.reverts'], slots: ['gauge.push-to-live'], default: 'tiles', states: GAUGE_STATES,
  variants: {
    tiles: { label: 'Tiles', render: (d, ctx) => section(ship.id, 'tiles', 'How we ship', `${ctx.slot('gauge.push-to-live')}<div class="pt-grid">${tile('Live last hour', d.ship.perHour, 'changes')}${tile('Main red, 24 h', d.ship.redMin, 'min')}${tile('Auto-reverts, 24 h', d.ship.reverts, '')}</div>`) },
    stack: { label: 'Gauge only', render: (d, ctx) => section(ship.id, 'stack', 'How we ship', ctx.slot('gauge.push-to-live', { size: 'small' })) },
  },
};

/** @type {Record<string, object>} */
export const CLUSTERS = Object.fromEntries([effortNow, recoveryToday, bests, strengthSet, fuelToday, ship].map((p) => [p.id, p]));
for (const p of Object.values(CLUSTERS)) LINE_OF[p.id] = p.line;

const screen = (id, variant, body) => `<div class="pt-screen pt-s-${variant}" data-part="${id}" data-line="${LINE_OF[id] ?? 'ride'}">${body}</div>`;

const ride = {
  id: 'screen.ride', level: 'page', fidelity: 'draft', line: 'ride', title: 'Ride: live', question: 'Mid-ride, at a glance: am I doing what was asked?',
  reads: ['ride.inBand'], slots: ['cluster.effort-now'], default: 'focus', states: GAUGE_STATES,
  variants: {
    focus: { label: 'Effort only', render: (d, ctx) => screen(ride.id, 'focus', ctx.slot('cluster.effort-now')) },
    full: { label: 'With time in target', render: (d, ctx) => screen(ride.id, 'full', `${ctx.slot('cluster.effort-now')}<p class="pt-note">In target ${fmt(d.ride.inBand)}% of this ride so far.</p>`) },
  },
};

const morning = {
  id: 'screen.morning', level: 'page', fidelity: 'draft', line: 'recovery', title: 'Morning check', question: 'Before training: how ready am I, and what\u2019s in reach?',
  reads: [], slots: ['cluster.recovery-today', 'cluster.power-curve'], default: 'recovery-first', states: ['on', 'under', 'missing'],
  variants: {
    'recovery-first': { label: 'Recovery first', render: (d, ctx) => screen(morning.id, 'recovery-first', `${ctx.slot('cluster.recovery-today')}${ctx.slot('cluster.power-curve')}`) },
    'bests-first': { label: 'Bests first', render: (d, ctx) => screen(morning.id, 'bests-first', `${ctx.slot('cluster.power-curve')}${ctx.slot('cluster.recovery-today')}`) },
  },
};

const lift = {
  id: 'screen.lift', level: 'page', fidelity: 'draft', line: 'strength', title: 'Lift: between sets', question: 'Between sets: did that count, and when do I go?',
  reads: [], slots: ['cluster.strength-set', 'cluster.fuel-today'], default: 'set-only', states: GAUGE_STATES,
  variants: {
    'set-only': { label: 'Set only', render: (d, ctx) => screen(lift.id, 'set-only', ctx.slot('cluster.strength-set')) },
    'with-fuel': { label: 'Set and fuel', render: (d, ctx) => screen(lift.id, 'with-fuel', `${ctx.slot('cluster.strength-set')}${ctx.slot('cluster.fuel-today')}`) },
  },
};

const team = {
  id: 'screen.team', level: 'page', fidelity: 'draft', line: 'team', title: 'Team pulse', question: 'How is the build going, as one glance?',
  reads: [], slots: ['cluster.ship'], default: 'pulse', states: GAUGE_STATES,
  variants: { pulse: { label: 'Pulse', render: (d, ctx) => screen(team.id, 'pulse', ctx.slot('cluster.ship')) } },
};

/** @type {Record<string, object>} */
export const SCREENS = Object.fromEntries([ride, morning, lift, team].map((p) => [p.id, p]));
for (const p of Object.values(SCREENS)) LINE_OF[p.id] = p.line;
