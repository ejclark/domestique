#!/usr/bin/env node
/**
 * Would a free receipt let a changed lifting page through? Faults are put into copies of it, one each, and every copy is walked and held
 * against the page as it stands, by the same plain code that gives the receipt (critic.mts). Run by hand on GitHub's machine when that code changes:
 *
 *   node tools/look/ask.mts run tools/critic/plants.mts --out "{out}" [--only stuck]
 *   ... --ride    the ride page: four faults in one copy, for a fresh reader to find (what one reader of a change catches, ADR 0094)
 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { alike, LIFT_LIKE, saidAlike, signature, stoodAlike, unseen } from './critic.mts';
import { filesOf, load } from './gate.mts';
import { walk } from './walk.mts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PAGE = 'strength.html';
const css = (line) => ['strength.css', null, `\n${line}\n`];
/** [what, a change?, [file, old text or null for "at the end", new text]] */
export const PLANTS = [
  ['a note in the code', false, ['src/strength/count.ts', null, '\n// nothing anybody sees\n']],
  ['a rule for a part that is not there', false, css('.nobody-has-this { color: red; }')],
  ['gray words a shade lighter', true, css('* { --muted: #9aa3b5 !important; }')],
  ['buttons four pixels lower', true, css('.st-lift button { min-height: 62px; }')],
  ['body letters one pixel smaller', true, css('.st-lift p, .st-lift li { font-size: 14px !important; }')],
  ['the rest clock hidden', true, css('#live [class*="clock"], #live [class*="count"] { visibility: hidden !important; }')],
  ['a unit gone from the weight', true, ['src/strength/words.ts', '`${step.weight} lb each hand`', '`${step.weight} each hand`']],
  ['a question in other words', true, ['src/strength/hurt-ask.ts', "title: 'Anything hurting, not just tired?'", "title: 'Anything hurting?'"]],
  ['what to do when stuck, on screen for 1.8 seconds and not 4.8', true, ['src/strength/put-down.ts', 'const STUCK_MS = 4800;', 'const STUCK_MS = 1800;']],
  ['a line gone while the clock waits', true, ['src/strength/buddy-ui.ts', "v.waiting ? 'The clock waits while we talk.' : ''", "''"]],
  ['the 3D lifter', true, ['src/lifter3d/tank.ts', null, '\n// another thread\n']],
] as const;

/** Four things that make the ride page worse: two in words, two in no word at all. [what, file, old text or null, new text] */
export const RIDE_PLANTS: [what: string, file: string, from: string|null, to: string][] = [
  ['Discard looks like the one to press', 'finish.css', null, '\n.fin-main { background: var(--panel); color: var(--text); }\n.fin-more .fin-act:nth-child(2) { background: var(--go); color: var(--on-go); }\n'],
  ['the big number of the Dial nearly gone', 'finish.css', null, '\n.dl-big { opacity: 0.22; }\n'],
  ['how long to hold to finish left out', 'src/kit/hold/end.ts', '`Hold ${holdWords} to ${word}`', '`Hold to ${word}`'],
  ['the watts still asked for once the pedals are lost', 'src/step-stack.ts', '=> b.standIn ?? (b.open', '=> (b.open'],
];

const copyOf = () => {
  const root = mkdtempSync(join(tmpdir(), 'plant-'));
  cpSync(ROOT, root, { recursive: true, filter: (f) => !/node_modules|\/\.git(\/|$)|metrics\/critic\//.test(f) });
  return root;
};
const put = (root, what, file, from, to) => {
  const was = readFileSync(join(root, file), 'utf8');
  if (from !== null && was.split(from).length !== 2) throw new Error(`${what}: its text is not in ${file} once`);
  writeFileSync(join(root, file), from === null ? was + to : was.replace(from, to));
};

async function main(a) {
  if (a.includes('--ride')) {
    const root = copyOf();
    for (const p of RIDE_PLANTS) put(root, ...p);
    await walk({ root, out: a[a.indexOf('--out') + 1], as: 'ride' });
    return 0;
  }
  const out = a[a.indexOf('--out') + 1], { also } = load(ROOT).screens[PAGE], told = [];
  mkdirSync(out, { recursive: true });
  const see = async (root, name) => {
    const dir = join(out, name);
    await walk({ root, out: dir, as: 'lift', size: '1512x860', onLaptop: true });
    const text = readFileSync(join(dir, 'walk.txt'), 'utf8'), rows = readFileSync(join(dir, 'walk.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    return { text, looks: signature(rows, text).looks, unseen: unseen(root, filesOf(root, PAGE, also)) };
  };
  const now = await see(ROOT, 'as-it-is');
  const one = async ([what, change, [file, from, to]]: (typeof PLANTS)[number], i: number) => {
    const root = copyOf();
    put(root, what, file, from, to);
    const then = await see(root, `plant-${i}`).catch(() => see(root, `plant-${i}`)); // a walk loses its way now and then
    const differs = [!alike(now.text, then.text, LIFT_LIKE) && 'words', !saidAlike(now.text, then.text) && 'speech', !stoodAlike(now.text, then.text) && 'how long a line stands', now.looks !== then.looks && 'pictures', now.unseen !== then.unseen && 'files no picture shows'].filter(Boolean);
    told.push({ what, change, free: !differs.length, differs, ok: change === Boolean(differs.length) });
  };
  const only = a.includes('--only') ? a[a.indexOf('--only') + 1] : '';
  for (const [i, p] of PLANTS.entries()) if (p[0].includes(only)) await one(p, i); // one at a time: side by side on one machine a walk loses its way
  for (const t of told) console.log(`${t.ok ? 'ok  ' : 'MISS'} ${t.what}: ${t.free ? 'free' : `a reader (${t.differs.join(', ')})`}`);
  writeFileSync(join(out, 'plants.json'), JSON.stringify(told, null, 1));
  return told.every((t) => t.ok) ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(e); process.exitCode = 1; });
