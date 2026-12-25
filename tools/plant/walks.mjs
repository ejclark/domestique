#!/usr/bin/env node
/**
 * Whole workouts with several things wrong on the way, at different places, and clean ones between them. No model.
 *
 *   node tools/plant/walks.mjs --out <folder> --key <file.json> [--seed 1] [--walks 3] [--clean 1] [--day easy] [--held only|without] [--only id,id]
 *
 * Each folder holds what the walk's critics read (walk.txt, NN.png) and beats.txt: the same workout on one page, a row for
 * each set and rest, taken only from what can be seen and heard.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { bases } from './bases.mjs';
import { dice, heldBack, shuffle } from './dice.mjs';
import { saboteur, WALK } from './faults-walk.mjs';

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** The longest a rest clock stood still: only a reader told so can know. */
const stands = (b) => { const c = b.clocks ?? []; const gaps = c.slice(1).map((x, i) => x[0] - c[i][0]); const most = Math.max(0, ...gaps); return most > 3 ? `the clock stood still for ${most} s` : ''; };
const WHERE = (at) => { const [x, y] = at.split(',').map(Number); return `${y < 4 ? 'top' : y > 6 ? 'bottom' : 'middle'} ${x < 4 ? 'left' : x > 6 ? 'right' : 'middle'}`; };
/** The workout as one page a person takes in at once. */
export function page(list) {
  return `${list.filter((b) => b.secs > 1 || b.says.length).map((b, i) => {
    const show = (k, name) => (b[k] ? `${name}: ${b[k]}${b.last?.[k] ? ` … ${b.last[k]}` : ''}` : '');
    const marks = b.of ? `marks ${b.done} of ${b.of}` : '';
    return [`${i + 1}. ${clock(b.at)}, ${b.secs} s  ${b.screen.toUpperCase()}`, [show('label', 'line'), b.lift && `name: ${b.lift}`, show('target', 'numbers'), show('next', 'next'), show('clock', 'clock'), stands(b), show('cue', 'tip'), b.logged && `written down: ${b.logged} reps`, b.left && `top left: ${b.left}${b.last?.left ? ` … ${b.last.left}` : ''}`, marks].filter(Boolean).join(' | '), `buttons: ${b.buttons.map((x) => { const [name, at] = x.split('@'); return b.screen === 'page' ? name.slice(0, 40) : /^(Set done|I'm ready|Skip rest)$/.test(name) ? `${name} (${WHERE(at)})` : name; }).join(', ')}`, ...b.says.map(([s, t]) => `says at +${s} s: ${t}`)].join('\n   ');
  }).join('\n')}\n`;
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
  const seed = opt('--seed', '1'), day = opt('--day', 'easy'), out = resolve(opt('--out'));
  const only = opt('--only')?.split(',');
  const back = heldBack(WALK);
  const held = opt('--held', 'without') === 'only';
  const r = dice(`walks-${seed}`);
  const pool = shuffle(WALK.filter((f) => (only ? only.includes(f.id) : back.has(f.id) === held)), r);
  const sets = Array.from({ length: Number(opt('--walks', 3)) }, () => []);
  for (const f of pool) { // spread them out: each workout takes one of a slot
    const free = sets.filter((s) => !s.some((x) => x.slot === f.slot)).sort((a, b) => a.length - b.length)[0];
    free?.push(f);
  }
  const jobs = shuffle([...sets.filter((s) => s.length), ...Array.from({ length: Number(opt('--clean', 1)) }, () => [])], r).map((faults, i) => ({ id: `w${seed}-${i + 1}`, faults }));
  mkdirSync(out, { recursive: true });
  await Promise.all(jobs.map(async (j) => {
    const dir = join(out, j.id);
    await bases({ out: dir, day, pictures: true, inject: j.faults.length ? saboteur(j.faults) : '' });
    writeFileSync(join(dir, 'beats.txt'), page(JSON.parse(readFileSync(join(dir, 'beats.json'), 'utf8'))));
  }));
  writeFileSync(resolve(opt('--key')), `${JSON.stringify(jobs.map((j) => ({ id: j.id, day, held: held && j.faults.length > 0, faults: j.faults.map(({ id, kind, hurts, what, late }) => ({ id, kind, hurts, what, late: Boolean(late), subtle: false })) })), null, 1)}\n`);
  for (const j of jobs) console.log(j.id, j.faults.map((f) => f.id).join(', ') || 'clean');
}
if (process.argv[1]?.endsWith('plant/walks.mjs')) main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
