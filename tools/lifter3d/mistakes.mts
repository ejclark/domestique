#!/usr/bin/env node
/**
 * Every lift's one common mistake, held beside its good rep, before anybody films it (how/pair.ts): what its technique sheet measures, whether the 3D man has it, and what else he does wrong in it.
 *   node tools/lifter3d/mistakes.mts [ids]      no ids: the lifts with no right beside wrong yet; --all: every lift; --json for a machine
 * its: the check the mistake is about, with its range and what backs it;  now: that measure on him at the far end, right > wrong;  besides: what the ruler (lifts/measure.mts) finds on the wrong one that the right one hasn't.
 */
import { LIFTS, loadLifts, FILES } from '../../src/lifter3d/lifts/index.ts';
import { onLegPiece } from '../../src/lifter3d/leg-lifts.ts';
import { SHEETS, type Check, type Sheet } from '../strength/sheets.ts';
import { perform } from '../../src/lifter3d/lifts/move.ts';
import { smooth } from '../../src/lifter3d/maths.ts';
import { FOLDS, PAIRS } from './how/pair.ts';
import { CHECKS } from './how/pair-checks.ts';
import { MEASURES, body, report, solid } from './lifts/measure.mts';

const two = (v) => Math.round(v * 100) / 100;
/** How far into it he is at k of the way, as the film has it (how/pair.ts foldAt): he starts right. */
export const folded = (k) => smooth(...FOLDS, k);
type Mistake = { id: string, mistake: string|null, sheet: boolean, dont: Sheet['dont'] | null, its: Partial<Check>[], views: Sheet['views'] | null, now?: { right: number[], wrong: number[] }, besides?: string[], changes?: string[] };
/** One lift's mistake beside its good rep. */
export function mistakeOf(id: string) {
  const lift = onLegPiece(LIFTS[id]), sheet: Sheet = SHEETS[id] ?? (CHECKS[id] && { checks: [CHECKS[id]] }), dont = sheet?.dont ?? null, measure = PAIRS[id]?.measure ?? dont?.measure ?? null, checks = (sheet?.checks ?? []).filter((c) => c.measure === measure && typeof c.at !== 'string');
  const out: Mistake = { id, mistake: lift.wrong ?? null, sheet: Boolean(sheet), dont, its: checks.map(({ at, min, max, aim, side, backing, src, fault }) => ({ at, min, max, aim, side, backing, src, fault })), views: sheet?.views ?? null };
  if (!lift.wrong) return out;
  const off = { ...lift, pose: (k, o) => lift.pose(k, { ...o, wrong: folded(k) }) }, name = (m) => m.check, was = new Map([lift, off].map((l) => { const r = report(l); return [l, [...r.sheet, ...r.body]]; })), had = new Set(was.get(lift).map(name));
  const show = perform(lift, body), stood = new Map<string, ReturnType<typeof solid>>(), S = (k, w) => { const at = `${k} ${w}`; if (!stood.has(at)) stood.set(at, solid(show.by(k, 0, 1, null, 0, w), lift)); return stood.get(at); }, read = (n, w) => ['near', 'far'].map((d) => two(MEASURES[n](S(1, w), d, S(0, 0), lift, 1)));
  if (measure && MEASURES[measure]) out.now = { right: read(measure, 0), wrong: read(measure, 1) };
  out.besides = was.get(off).filter((m) => !had.has(name(m))).map((m) => `${m.check}: ${m.reads}, wants ${m.wants}`);
  out.changes = Object.keys(MEASURES).map((n) => [n, read(n, 0), read(n, 1)] as const).filter(([, a, b]) => a.some((v, i) => Math.abs(v - b[i]) > (Math.abs(v) + Math.abs(b[i]) > 3 ? 3 : 0.1))).map(([n, a, b]) => `${n} ${a.join('/')} > ${b.join('/')}`);
  return out;
}

if (process.argv[1]?.endsWith('lifter3d/mistakes.mts')) {
  const args = process.argv.slice(2), named = args.filter((a) => !a.startsWith('--')).flatMap((a) => a.split(',')); await loadLifts();
  for (const id of named.length ? named : FILES.filter((x) => args.includes('--all') || !PAIRS[x])) {
    const m = mistakeOf(id); if (args.includes('--json')) { console.log(JSON.stringify(m)); continue; }
    console.log(`\n${id}: ${m.mistake ?? 'NO MISTAKE POSE'}${m.sheet ? '' : '   NO SHEET'}\n  dont ${JSON.stringify(m.dont)}  main ${m.views?.main.view ?? ''}${m.views?.second ? `, second ${m.views.second.view}: ${m.views.second.why}` : ''}`);
    for (const c of m.its) console.log(`  its  at ${JSON.stringify(c.at)} ${c.min ?? ''}..${c.max ?? ''} aim ${c.aim}${c.side ? ` ${c.side}` : ''} [${c.backing}: ${c.src.join(', ')}] ${c.fault}`);
    if (m.now) console.log(`  now  ${m.now.right.join('/')} > ${m.now.wrong.join('/')}`); if (m.besides) console.log(`  besides  ${m.besides.join('\n           ') || 'nothing'}\n  changes  ${m.changes.join('; ')}`);
  }
}
