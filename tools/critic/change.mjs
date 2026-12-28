#!/usr/bin/env node
/**
 * A reading that fits the change (ADR 0114): every screen of the lifting page before and after, on the laptop, the TV and the phone, and
 * what the coach says, compared by plain code. No tokens, about ten minutes. Then one of three:
 *
 *   none   nothing a person sees or hears has changed: the last reading still holds, and the proof is saved with the receipt
 *   part   one fresh reader gets the changed screens and lines and nothing else
 *   full   the whole reading (critic.mjs --full): a release that joins several lifting changes, or something this can't see
 *
 *   node tools/critic/change.mjs [--base origin/main] [--root <checkout>] [--release]    no browser: the whole reading, or the line that has GitHub take the pictures
 *   node tools/critic/change.mjs --looked <dir> [the same words]                          what came home: a free receipt, or one reader's prompt
 *   ... --dry   say what it would do, also when the base was never read; writes nothing
 *   node tools/critic/change.mjs --shoot <base commit> --near "pain,saved data" --out <dir> [--root <checkout>]    on GitHub's machine only (docs/look.md)
 *
 * It only knows what CHANGED. A fault that was there before stays there unseen: that is what the full reading of a release is for.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodePng } from '../fidelity/png.mjs';
import { filesOf, fingerprint, load } from './gate.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PAGE = 'strength.html';
export const SIZES = ['laptop', 'tv', 'phone'];
/** Pixels that may differ on a screen whose words are the same: the edge of a letter. */
const SPECK = 40;
/** The most a clock that is one minute off can change, in pixels. */
const CLOCK = 700;
/** More than this part of the screens changed: the whole reading costs no more. */
const MOST = 0.4;
/** How often what differs is photographed again before it counts. */
const TRIES = 3;
/** Seconds a line may stay longer or shorter from one walk to the next, on the same page. */
const STAY = 3;

/** Always read, however small, and the screens that show it. First by the file's name, then by the words in the lines that changed. */
export const TOUCHY = [
  { what: 'pain', file: /hurt|safety|heart-guard/, line: /\b(hurts?|hurting|pain|injur\w+)\b/i, screens: /^hurt-/ },
  { what: 'help', file: /safety|\bhelp\b/, line: /\b(emergency|doctor|911|call for help)\b/i, screens: /^hurt-|^options$|^touched-options$/ },
  { what: 'saved data', file: /saved|store\.|keep|save\.|src\/home\//, line: /\b(localStorage|indexedDB)\b|\.(remove|clear|purge)\(/, screens: /^left-open|^resumed$|^finish$|^finish-early$|^progress$/ },
  { what: 'sign-in', file: /src\/home\/(arrive|return|sync|where|another)|sign-?in/, line: /\bsign(ed)?[- ]?in\b/i, screens: /^start-first$|^settings$/ },
];
/** What no picture here shows: his 3D body (a flat figure stands in without a graphics card), sounds, and the voice itself. */
export const BLIND = /lifter3d|\.glb$|\.(mp3|wav|ogg)$|voice|\.py$/;

/** The words without the clock: loading takes a second more or less, and "Done by 3:21" becomes 3:22. */
export const still = (words) => [words].flat().join(' | ').replace(/\d+:\d\d/g, '#').replace(/\b\d+ min (early|late|behind|over)\b/g, '# min $1');

/** Is this one screen the same? @param {{words: unknown, said: unknown}} a @param {{words: unknown, said: unknown}} b @param {number} pixels how many differ */
export function same(a, b, pixels) {
  if (JSON.stringify(a.said ?? null) !== JSON.stringify(b.said ?? null)) return false;
  if (still(a.words) !== still(b.words)) return false;
  return pixels <= ([a.words].flat().join() === [b.words].flat().join() ? SPECK : CLOCK);
}

/** Fewer than this many in a square of 8 by 8 is the edge of a letter drawn a hair differently, as happens from one run to the next on the phone's fine screen. A thin line is 8. */
const EDGE = 8;
/** How many pixels differ to the eye, stray ones left out. Two files alike to the byte aren't opened. */
export function pixels(a, b) {
  const [x, y] = [readFileSync(a), readFileSync(b)];
  if (x.equals(y)) return 0;
  const [p, q] = [decodePng(x), decodePng(y)];
  if (p.width !== q.width || p.height !== q.height) return Infinity;
  return crowded(p.data, q.data, p.width, p.data.length / (p.width * p.height));
}

/** @param {Uint8Array} p @param {Uint8Array} q two pictures as raw red, green, blue, and a fourth when `step` is 4 */
export function crowded(p, q, width, step = 3) {
  const squares = new Map();
  for (let i = 0; i < p.length; i += step) {
    if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) <= 36) continue;
    const at = i / step, k = Math.floor(at / width / 8) * width + ((at % width) >> 3);
    squares.set(k, (squares.get(k) ?? 0) + 1);
  }
  return [...squares.values()].reduce((sum, n) => sum + (n >= EDGE ? n : 0), 0);
}

/** What is said and done in a walk, in order, and how long each line stood on the screen. */
function heardOf(text) {
  const said = [], stood = [];
  for (const l of text.split('\n')) {
    const [, who, what] = /^\d+:\d\d  ([A-Z][A-Z ]+?)(?: \([^)]*\))?: (.*)/.exec(l) ?? [];
    if (who && !/^(ON SCREEN NOW|GONE|PICTURE)/.test(who)) said.push(`${who}: ${still(what)}`);
    if (/^\d+:\d\d  GONE AGAIN/.test(l)) for (const m of l.matchAll(/"(.*?)" after ([\d.]+) s/g)) stood.push([still(m[1]), Number(m[2])]);
  }
  return { said, stood };
}

/** Lines of a walk that came, went, or stand clearly longer or shorter. @returns {string[]} */
export function lines(was, is) {
  const [a, b] = [heardOf(was), heardOf(is)], out = [];
  const count = (l) => l.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());
  const [ca, cb] = [count(a.said), count(b.said)];
  for (const [x, n] of ca) if ((cb.get(x) ?? 0) < n) out.push(`no longer: ${x}`);
  for (const [x, n] of cb) if ((ca.get(x) ?? 0) < n) out.push(`new: ${x}`);
  if (!out.length && a.said.join('\n') !== b.said.join('\n')) out.push('the same lines, in another order');
  const longest = (l) => l.reduce((m, [x, s]) => m.set(x, Math.max(m.get(x) ?? 0, s)), new Map());
  const [la, lb] = [longest(a.stood), longest(b.stood)];
  for (const [x, s] of la) if (lb.has(x) && Math.abs(lb.get(x) - s) > STAY) out.push(`stands ${lb.get(x)} s instead of ${s}: ${x}`);
  return out;
}

/** What kinds of touchy thing a change goes near. @param {string[]} files that reach the page and changed @param {string} diff only its + and - lines */
export const touches = (files, diff) => TOUCHY.filter((t) => files.some((f) => t.file.test(f)) || t.line.test(diff));

/** How much of a reading this change needs, and why. @param {{read: boolean, joined: number, files: string[], touchy: object[], changed: number, of: number, lines: number}} o */
export function fit({ read, joined, files, touchy, changed, of, lines: said }) {
  if (!read) return { reading: 'full', why: 'the version it comes from was never read' };
  if (joined > 1) return { reading: 'full', why: `a release that joins several lifting changes (${joined} joins since its base)` };
  const unseen = files.filter((f) => BLIND.test(f));
  if (unseen.length) return { reading: 'full', why: `no picture here shows what changed in ${unseen.slice(0, 3).join(', ')}` };
  if (changed > MOST * of) return { reading: 'full', why: `${changed} of ${of} screens changed` };
  if (touchy.length) return { reading: 'part', why: `it goes near ${touchy.map((t) => t.what).join(' and ')}, which a person always reads` };
  if (changed || said) return { reading: 'part', why: `${changed} of ${of} screens and ${said} spoken or timed lines changed` };
  return { reading: 'none', why: `all ${of} screens and every spoken line are as they were` };
}

const git = (root, ...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 2 ** 28 }).trim();

/** How many branches that change this page a version joins since its base; one change by itself is 1. */
export function joins(root, base, files) {
  const merged = git(root, 'log', '--merges', '--format=%H %P', `${base}..HEAD`).split('\n').filter(Boolean).map((l) => l.split(' '));
  const own = merged.filter(([, first, second]) => {
    if (!second || git(root, 'merge-base', second, base) === git(root, 'rev-parse', second)) return false; // main joined in: nothing new
    return git(root, 'diff', '--name-only', `${first}...${second}`, '--', ...files).length > 0;
  });
  return Math.max(1, own.length);
}

/** Every screen and the walk of one version, kept by its fingerprint so the base is only photographed once. */
async function shoot(root, print, { walks, out = join(tmpdir(), 'domestique-change', print) } = {}) {
  const { states } = await import('./states.mjs');
  if (walks || !existsSync(join(out, 'states.json'))) await states({ root, out, sizes: SIZES, ...(walks && { walks }) });
  if (!walks && !existsSync(join(out, 'walk.txt'))) await (await import('./walk.mjs')).walk({ root, out, as: 'lift', size: '1512x860', onLaptop: true });
  return out;
}
const rowsOf = (dir) => JSON.parse(readFileSync(join(dir, 'states.json'), 'utf8')).rows;
const key = (r) => `${r.size}/${r.state}`;

/** The screens that differ between two folders. */
export function compare(was, is) {
  const [a, b] = [new Map(rowsOf(was).map((r) => [key(r), r])), new Map(rowsOf(is).map((r) => [key(r), r]))];
  return [...new Set([...a.keys(), ...b.keys()])].sort().flatMap((k) => {
    const [x, y] = [a.get(k), b.get(k)];
    if (!x || !y) return [{ key: k, state: (x ?? y).state, walk: (x ?? y).walk, why: x ? 'gone' : 'new' }];
    const n = pixels(join(was, `${k}.png`), join(is, `${k}.png`));
    return same(x, y, n) ? [] : [{ key: k, state: x.state, walk: x.walk, why: still(x.words) === still(y.words) ? `${n} pixels` : 'words' }];
  });
}

/** Of the screens that differed in words, those that read the same as before in the last pictures, taken for the reader: that was chance too. */
export const byChance = (left, last, before) => left.filter((l) => l.why === 'words' && last.some((r) => key(r) === l.key) && before.some((x) => key(x) === l.key
  && still(x.words) === still(last.find((r) => key(r) === l.key).words) && JSON.stringify(x.said ?? null) === JSON.stringify(last.find((r) => key(r) === l.key).said ?? null))).map((l) => l.key);

/** Do two folders show this screen differently? One that wasn't photographed there says nothing. */
function differs(was, is, k) {
  if (!existsSync(join(was, `${k}.png`)) || !existsSync(join(is, `${k}.png`))) return true;
  const find = (d) => rowsOf(d).find((r) => key(r) === k);
  return !same(find(was), find(is), pixels(join(was, `${k}.png`), join(is, `${k}.png`)));
}

/** Photograph both, compare, and look again at what differs: a second pair that matches was the clock. */
export async function measure(before, after, prints) {
  const { WALKS } = await import('./states.mjs');
  const [was, is] = await Promise.all([shoot(before, prints[0]), shoot(after, prints[1])]); // most of it is waiting: both at once
  // Some screens settle one way or the other by chance (a scrollbar still fading): every shot of the one against every shot of the other. A real change never matches.
  let left = compare(was, is);
  const old = [was], now = [is], sure = [];
  for (let n = 1; n <= TRIES && left.length && left.length < MOST * rowsOf(is).length; n += 1) {
    const walks = WALKS.filter((w) => left.some((l) => l.walk === w.name));
    const [x, y] = await Promise.all([shoot(before, '', { walks, out: `${was}-again${n}` }), shoot(after, '', { walks, out: `${is}-again${n}` })]);
    old.push(x);
    now.push(y);
    left = left.filter((l) => old.every((o) => now.every((m) => differs(o, m, l.key))));
    // each version the same as itself, and still not the same as the other: that is a change, no need to look a third time
    const settled = left.filter((l) => !differs(old.at(-2), x, l.key) && !differs(now.at(-2), y, l.key));
    sure.push(...settled);
    left = left.filter((l) => !settled.includes(l));
  }
  left = [...sure, ...left].sort((p, q) => (p.key < q.key ? -1 : 1));
  const text = (d) => readFileSync(join(d, 'walk.txt'), 'utf8');
  return { was, is, of: rowsOf(is).length, left, lines: lines(text(was), text(is)) };
}

/** The screens a reader gets: what changed, at the largest size it changed on, and those that show a touchy thing the change goes near, on the laptop. */
export function pick(m, touchy) {
  const at = new Map();
  for (const s of [...SIZES].reverse()) for (const l of m.left) if (l.key.startsWith(`${s}/`) && l.why !== 'gone') at.set(l.state, l.key);
  for (const r of rowsOf(m.is)) if (r.size === 'laptop' && !at.has(r.state) && touchy.some((t) => t.screens.test(r.state))) at.set(r.state, key(r));
  return [...at.values()].sort();
}

/** On GitHub's machine: both versions photographed and compared, and what a reader would need, in one folder. */
async function shootBoth(root, base, near, out) {
  const { also } = load(ROOT).screens[PAGE], old = join(tmpdir(), 'domestique-change', 'before');
  git(root, 'fetch', '-q', '--depth=1', 'origin', base);
  git(root, 'worktree', 'add', '-q', '--detach', old, base);
  const prints = [fingerprint(old, PAGE, also), fingerprint(root, PAGE, also)];
  const m = await measure(old, root, prints);
  const show = pick(m, TOUCHY.filter((t) => near.includes(t.what))), codes = {};
  mkdirSync(out, { recursive: true });
  for (const [f, as] of [['walk.jsonl', 'walk.jsonl'], ['walk.txt', 'walk-all.txt'], ['sizes.txt', 'sizes-all.txt']]) copyFileSync(join(m.is, f), join(out, as));
  if (show.length) {
    const { WALKS, states } = await import('./states.mjs');
    const { codeHash } = await import('./walk.mjs');
    const at = rowsOf(m.is).filter((r) => show.includes(key(r))), then = rowsOf(m.was), marked = join(tmpdir(), 'domestique-change', 'marked');
    await states({ root, out: marked, sizes: SIZES.filter((x) => at.some((r) => r.size === x)), only: at.map((r) => r.state), walks: WALKS.filter((w) => at.some((r) => r.walk === w.name)), mark: true });
    const now = rowsOf(marked), told = [], unlike = [], chance = byChance(m.left, now, then);
    m.left = m.left.filter((l) => !chance.includes(l.key));
    const shown = pick(m, TOUCHY.filter((t) => near.includes(t.what)));
    for (const [i, k] of shown.entries()) {
      const r = now.find((x) => key(x) === k), x = then.find((y) => key(y) === k), name = `${String(i + 1).padStart(2, '0')}.png`;
      if (!r) throw new Error(`${k} could not be photographed again`);
      copyFileSync(join(marked, r.picture), join(out, name));
      if (x) copyFileSync(join(m.was, x.picture), join(out, `before-${name}`));
      codes[name] = codeHash(name, r.code);
      told.push(`PICTURE ${name} (${r.size}): ${r.moment}\n  ON SCREEN: ${[r.words].flat().join(' | ')}\n  SAID JUST BEFORE: ${(r.said ?? []).join(' ')}`);
      const has = new Set([r.words].flat().map(still)), had = new Set([x?.words ?? []].flat().map(still));
      unlike.push(`${name}: ${x ? `before, it looked like before-${name} (open that too; it has no code)` : 'a new screen'}`, ...[x?.words ?? []].flat().filter((w) => !has.has(still(w))).map((w) => `  gone: ${w}`), ...(x ? [r.words].flat().filter((w) => !had.has(still(w))).map((w) => `  new: ${w}`) : []));
    }
    writeFileSync(join(out, 'walk.txt'), `(Only the screens that changed, or that show what this change goes near. The rest is as it was.)\n${told.join('\n')}\n`);
    writeFileSync(join(out, 'changed.txt'), `${unlike.join('\n')}\n\nSAID, OR STANDING SHORTER OR LONGER\n${m.lines.join('\n') || '(nothing)'}\n`);
    writeFileSync(join(out, 'sizes.txt'), 'Weigh it by the pictures.\n');
  }
  writeFileSync(join(out, 'change.json'), `${JSON.stringify({ base, prints, near, screens: m.of, changed: m.left.map(({ key: k, why }) => ({ screen: k, why })), lines: m.lines, codes }, null, 1)}\n`);
  return `${m.left.length} of ${m.of} screens and ${m.lines.length} lines changed; ${Object.keys(codes).length} for a reader`;
}

async function main(a) {
  const opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  const root = resolve(opt('--root', ROOT)), dry = a.includes('--dry');
  if (opt('--shoot')) {
    if (!process.env.GITHUB_ACTIONS) throw new Error('nobody starts a browser from a shell (docs/look.md): run this without --shoot, it prints what to ask GitHub for');
    return shootBoth(root, opt('--shoot'), opt('--near', '').split(',').filter(Boolean), resolve(opt('--out')));
  }
  const base = git(root, 'merge-base', opt('--base', 'origin/main'), 'HEAD');
  const { screens, rows } = load(ROOT), also = screens[PAGE].also;
  const old = join(tmpdir(), 'domestique-change', `at-${base.slice(0, 12)}`);
  if (!existsSync(old)) { mkdirSync(join(old, '..'), { recursive: true }); git(root, 'worktree', 'add', '-q', '--detach', old, base); }
  const prints = [fingerprint(old, PAGE, also), fingerprint(root, PAGE, also)];
  if (prints[0] === prints[1]) return 'No file of the lifting page changed: nothing to read.';
  const files = [...new Set([...filesOf(old, PAGE, also), ...filesOf(root, PAGE, also)])];
  const touched = git(root, 'diff', '--name-only', base, '--', ...files).split('\n').filter(Boolean);
  const diff = git(root, 'diff', '-U0', base, '--', ...touched).split('\n').filter((l) => /^[+-](?![+-])/.test(l) && !/^[+-]\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
  const was = rows.filter((r) => r.page === PAGE && r.fingerprint === prints[0]).at(-1);
  const touchy = touches(touched, diff), near = touchy.map((t) => t.what).join(',');
  const ask = { read: Boolean(was) || dry, joined: a.includes('--release') ? 2 : joins(root, base, files), files: touched, touchy };
  const early = fit({ ...ask, changed: 0, of: 1, lines: 0 });
  if (early.reading === 'full') return `The whole reading: ${early.why}. Run: node tools/look/ask.mjs critic`;
  const looked = opt('--looked') && resolve(opt('--looked'));
  if (!looked) return `Pictures first, before and after, no tokens:\n  node tools/look/ask.mjs run tools/critic/change.mjs --shoot ${base}${near ? ` --near "${near}"` : ''} --out "{out}" --wait 1500 --to <dir>\nThen: node tools/critic/change.mjs --looked <dir>`;
  const m = JSON.parse(readFileSync(join(looked, 'change.json'), 'utf8'));
  if (m.prints.join() !== prints.join()) throw new Error(`those pictures are of ${m.prints.join(' and ')}, and this is ${prints.join(' and ')}: ask again for this commit`);
  if (near.split(',').some((n) => n && !m.near.includes(n))) throw new Error(`those pictures leave out ${near}: ask again with --near "${near}"`);
  const got = fit({ ...ask, changed: m.changed.length, of: m.screens, lines: m.lines.length });
  const proof = { base, prints, files: touched, ...got, screens: m.screens, changed: m.changed, lines: m.lines };
  const say = `${{ none: 'No reader needed', part: 'One reader, only for what changed', full: 'The whole reading' }[got.reading]}: ${got.why}.`;
  if (dry) return `${say}\n${JSON.stringify({ ...proof, pictures: Object.keys(m.codes).length }, null, 1)}`;
  if (got.reading === 'full') return `${say} Run: node tools/look/ask.mjs critic`;
  const { settleChange } = await import('./critic.mjs');
  return `${say}\n${settleChange({ looked, page: PAGE, print: prints[1], was, rows, proof, codes: m.codes, at: new Date().toISOString().slice(0, 10) })}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((t) => { console.log(t); process.exit(); }, (e) => { console.error(`✗ ${e.message}`); process.exit(1); });
}
