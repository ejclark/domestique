#!/usr/bin/env node
/**
 * One picture of three seasons: the dumbbells the plan asks for beside the dumbbells that would fit, for a good, an average and
 * a messy nine weeks. The middle of 60 made-up lifters each. Writes an SVG.
 *
 *   node tools/season/picture.mjs out.svg [--lift db-bench] [--at <ref> | --try twice]
 */
import { writeFileSync } from 'node:fs';
import { draw } from './lifter.js';
import { PEOPLE } from './people.js';
import { REPO, copyAt, copyWith, loadRules } from './rules.js';
import { season } from './season.js';
import { TRIES } from './tries.js';

const { says, ...ORDINARY } = PEOPLE['knows the weights'];
/** The three seasons: the same lifter each time, only the weeks differ. */
const SEASONS = {
  Good: { says: 'every workout, sleeps well', set: { ...ORDINARY, misses: 'none', badNights: 0 } },
  Average: { says: 'misses the odd day', set: ORDINARY },
  Messy: { says: '2 weeks away, bad sleep, misses', set: { ...ORDINARY, misses: 'one a week', away: 15, awayFrom: 21, badNights: 0.45 } },
};
const WEEKS = 9;
const mid = (l) => l.toSorted((a, b) => a - b)[Math.floor(l.length / 2)];

/** Week by week: what was asked and what would have fitted, the middle lifter. */
export async function lines(R, set, ex, n = 60) {
  const all = await Promise.all(Array.from({ length: n }, (_, k) => season(R, draw(`picture-${k}`, set))));
  return Array.from({ length: WEEKS }, (_, w) => {
    const asked = all.map((s) => s.workouts.filter((x) => x.week === w).flatMap((x) => x.sets).filter((x) => x.ex === ex)[0]?.weight).filter(Boolean);
    return { asked: asked.length > n / 2 ? mid(asked) : null, fits: mid(all.map((s) => s.truth[w].fits[ex])) };
  });
}

const C = { bg: '#040a16', panel: '#0a1428', text: '#c8d3e6', strong: '#dbe4f2', muted: '#8fa0c0', plan: '#1aa8be', fit: '#a8d936', gap: '#e09a1c', edge: '#22304d' };
const round = (x) => Math.round(x * 10) / 10;

/** @param {Record<string, {asked: number|null, fits: number}[]>} data @param {string} name the lift in words */
export function draw3(data, name) {
  const [W, H, PW, PH, X0, Y0] = [1280, 720, 350, 330, 80, 230];
  const values = Object.values(data).flat().flatMap((p) => [p.asked, p.fits]).filter(Boolean);
  const lo = Math.floor((Math.min(...values) - 2) / 5) * 5;
  const hi = Math.ceil((Math.max(...values) + 1) / 5) * 5;
  const text = (x, y, s, size, fill = C.text, more = '') => `<text x="${x}" y="${y}" font-family="Inter, sans-serif" font-size="${size}" fill="${fill}" ${more}>${s}</text>`;
  const panels = Object.entries(data).map(([title, pts], k) => {
    const left = X0 + k * (PW + 50);
    const x = (w) => left + 14 + (w * (PW - 90)) / (WEEKS - 1);
    const y = (v) => Y0 + PH - ((v - lo) * PH) / (hi - lo);
    const has = pts.map((p, w) => ({ ...p, w })).filter((p) => p.asked);
    /** The asked weight as it is: flat until it changes, nothing while away. */
    const steps = has.map((p, i) => {
      const prev = has[i - 1];
      if (!prev || prev.w < p.w - 1) return `M${round(x(p.w))} ${round(y(p.asked))}`;
      return `L${round(x(p.w))} ${round(y(prev.asked))}L${round(x(p.w))} ${round(y(p.asked))}`;
    }).join('');
    const runs = has.reduce((out, p) => { const r = out.at(-1); if (r && r.at(-1).w === p.w - 1) r.push(p); else out.push([p]); return out; }, []);
    const under = (r) => r.toReversed().map((p, i, l) => `L${round(x(p.w))} ${round(y(p.asked))}${l[i + 1] ? `L${round(x(p.w))} ${round(y(l[i + 1].asked))}` : ''}`).join('');
    const path = (list, f) => list.map((p, i) => `${i ? 'L' : 'M'}${round(x(p.w))} ${round(y(f(p)))}`).join('');
    const all = pts.map((p, w) => ({ ...p, w }));
    const end = has.at(-1);
    const grid = Array.from({ length: (hi - lo) / 5 + 1 }, (_, n) => lo + n * 5).map((v) => `<line x1="${left}" x2="${left + PW - 60}" y1="${y(v)}" y2="${y(v)}" stroke="${C.edge}"/>${k ? '' : text(left - 12, y(v) + 6, v, 17, C.muted, 'text-anchor="end"')}`).join('');
    const area = runs.map((r) => `<path d="${path(r, (p) => Math.max(p.fits, p.asked))}${under(r)}Z" fill="${C.gap}" fill-opacity="0.28"/>`).join('');
    const [a, b] = [y(end.asked), y(all.at(-1).fits)];
    const apart = a - b < 30 ? (30 - (a - b)) / 2 : 0;
    return `${text(left, Y0 - 52, title, 30, C.strong, 'font-weight="700"')}${text(left, Y0 - 24, SEASONS[title].says, 18, C.muted)}${grid}${area}
<path d="${path(all, (p) => p.fits)}" fill="none" stroke="${C.fit}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="2 9"/>
<path d="${steps}" fill="none" stroke="${C.plan}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
<circle cx="${x(8)}" cy="${b}" r="6" fill="${C.fit}"/><circle cx="${x(end.w)}" cy="${a}" r="6" fill="${C.plan}"/>
${text(x(8) + 14, b + 9 - apart, Math.round(all.at(-1).fits), 28, C.strong, 'font-weight="700"')}${text(x(end.w) + 14, a + 9 + apart, end.asked, 28, C.strong, 'font-weight="700"')}
${text(x(0), Y0 + PH + 30, 'Dec 28', 17, C.muted)}${text(x(8), Y0 + PH + 30, 'Feb 28', 17, C.muted, 'text-anchor="middle"')}`;
  }).join('\n');
  const key = `<line x1="80" x2="120" y1="640" y2="640" stroke="${C.plan}" stroke-width="5" stroke-linecap="round"/>${text(132, 646, 'the plan asks', 20)}
<line x1="300" x2="340" y1="640" y2="640" stroke="${C.fit}" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/>${text(352, 646, 'would fit: 10 reps with 2 left', 20)}
<rect x="670" y="628" width="40" height="22" fill="${C.gap}" fill-opacity="0.28"/>${text(722, 646, 'too light', 20)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${C.bg}"/>
${text(80, 70, 'The plan goes up slower than the lifter', 42, C.strong, 'font-weight="800"')}${text(80, 106, `${name}, lb in each hand, nine weeks`, 21, C.muted)}
<rect x="1060" y="36" width="140" height="40" rx="20" fill="none" stroke="${C.gap}" stroke-width="2"/>${text(1130, 63, 'PRETEND', 20, C.gap, 'text-anchor="middle" font-weight="700" letter-spacing="2"')}
${panels}${key}${text(80, 694, 'Made-up lifters, the middle of 60 each. It shows how our rules behave, not what a real body will do.', 17, C.muted)}</svg>`;
}

const [out] = process.argv.slice(2);
if (process.argv[1]?.endsWith('picture.mjs')) {
  if (!out) { console.error('usage: node tools/season/picture.mjs out.svg [--lift db-bench] [--at ref | --try name]'); process.exit(2); }
  const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : undefined);
  const dir = opt('--at') ? copyAt(opt('--at')) : opt('--try') ? copyWith(opt('--try').split('+').flatMap((t) => TRIES[t].edits)) : REPO;
  const R = await loadRules(dir);
  const ex = opt('--lift') ?? 'db-bench';
  const data = {};
  for (const [k, s] of Object.entries(SEASONS)) data[k] = await lines(R, s.set, ex);
  writeFileSync(out, draw3(data, R.EXERCISES[ex].name));
  console.log(JSON.stringify(data));
}
