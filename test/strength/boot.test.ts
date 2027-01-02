/** The lifting page when one of its own files gets lost on the way: what its boot guard does. In a real browser, file by file: tools/e2e/lost-file.mts. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import '../../tools/e2e/run.mts'; // first: it lists the check, which needs it
import { asked, pick } from '../../tools/e2e/lost-file.mts';

const page = readFileSync(new URL('../../strength.html', import.meta.url), 'utf8');
const guard = page.match(/<script id="boot-guard">([\s\S]*?)<\/script>/)?.[1];
const HOME = 'https://home.test/';
const script = (src = `${HOME}src/strength/main.js`) => ({ tagName: 'SCRIPT', src });
const sheet = (href = `${HOME}week.css`, rel = 'stylesheet') => ({ tagName: 'LINK', rel, href });

/** As much of a page as the guard touches. marked: its parts changed, while it watches them. */
type Page = {
  reloads: number, kept: Map<string, string>, start: { textContent: string, disabled: boolean, onclick: () => void }, line: { hidden: boolean }, dataset: Record<string, string>, sessionStorage: Shelf,
  setTimeout: (fn: () => void, ms: number) => number, clearTimeout: (id: number) => void, addEventListener: (type: string, fn: (e?: object) => void) => void, MutationObserver: new (fn: (list: object[], by: object) => void) => object,
  location: { origin: string, reload: () => void }, marked?: () => void, document?: object, window?: Page,
};
/** The guard on a page of its own. tried: times it was loaded again already; storage: false where the browser keeps nothing. */
function open({ tried = 0, storage = true }: { tried?: number; storage?: boolean } = {}) {
  const kept = new Map(tried ? [['domestique:boot-retry', String(tried)]] : []), on: Loose = {}, timers = [];
  const no = () => { throw new Error('not here'); };
  const start = { textContent: 'Getting ready', disabled: true, onclick: null }, line = { hidden: true };
  const env: Page = {
    reloads: 0, kept, start, line, dataset: {},
    sessionStorage: storage ? { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) } : { getItem: no, setItem: no, removeItem: no },
    setTimeout: (fn, ms) => timers.push({ fn, ms }), clearTimeout: (id) => { timers[id - 1].fn = () => {}; },
    addEventListener: (type, fn) => { (on[type] ??= []).push(fn); },
    MutationObserver: class {
    declare fn: (list: object[], by: object) => void; constructor(fn) { this.fn = fn; } observe() { env.marked = () => this.fn([], this); } disconnect() { env.marked = () => {}; } },
    location: { origin: 'https://home.test', reload: () => { env.reloads += 1; } },
  };
  env.document = { documentElement: { dataset: env.dataset }, getElementById: (id) => ({ start, 'boot-failed': line })[id], addEventListener: env.addEventListener };
  env.window = env;
  runInNewContext(guard, env);
  return Object.assign(env, {
    lose: (target) => { for (const fn of on.error) fn({ target }); },
    wait: () => { for (const t of timers) t.fn(); return timers[0].ms; },
    ready: () => { env.dataset.ready = 'strength'; start.textContent = 'Start'; start.disabled = false; for (const fn of on['domestique:booted']) fn(); },
  });
}

test('Q: A file got lost as I opened it. Does Start still work?', () => {
  for (const lost of [script(), sheet()]) {
    const p = open();
    p.lose(lost);
    assert.equal(p.reloads, 1, 'loaded once more, right away');
    assert.equal(p.line.hidden, true, 'and nothing is said yet');
    p.lose(script());
    assert.equal(p.reloads, 1, 'once, however many are lost');
  }
});

test('Q: On a weak signal I get the new page with the kept, older scripts. Can I press Start?', () => {
  const p = open();
  p.marked();
  assert.equal(p.start.disabled, true, 'not before the scripts say they are ready');
  p.start.textContent = 'Start';
  p.dataset.ready = 'strength'; // an older main.ts says only this, and never lets Start go
  p.marked();
  assert.deepEqual([p.start.textContent, p.start.disabled, p.line.hidden], ['Start', false, true]);
});

test('Q: It got lost again. What does it tell me?', () => {
  const p = open({ tried: 1 });
  p.lose(script());
  assert.equal(p.reloads, 0, 'never round and round');
  assert.equal(p.line.hidden, false);
  assert.deepEqual([p.start.textContent, p.start.disabled], ['Load again', false], 'no button that does nothing');
  p.start.onclick();
  assert.equal(p.reloads, 1);
  // a browser that keeps nothing can't count: it says so instead of going round
  const bare = open({ storage: false });
  bare.lose(script());
  assert.deepEqual([bare.reloads, bare.line.hidden], [0, false]);
});

test('Q: Nothing comes at all, or it only takes long?', () => {
  const p = open();
  assert.ok(p.wait() >= 20000, 'a slow phone needs some 8 seconds, and is left alone');
  assert.deepEqual([p.reloads, p.line.hidden, p.start.textContent], [0, false, 'Load again']);
  p.ready();
  assert.deepEqual([p.line.hidden, p.start.textContent, p.start.onclick], [true, 'Start', null], 'it came after all');
});

test('a page that opened stands the guard down, and forgets it was tried', () => {
  const p = open({ tried: 1 });
  p.ready();
  p.lose(script());
  p.wait();
  assert.deepEqual([p.reloads, p.line.hidden, p.start.textContent, p.kept.size], [0, true, 'Start', 0]);
  // a sheet lost twice: everything works, and the line says why it looks odd
  const odd = open({ tried: 1 });
  odd.lose(sheet());
  odd.ready();
  assert.deepEqual([odd.line.hidden, odd.start.textContent, odd.start.onclick], [false, 'Start', null]);
});

test('what is not ours, or not needed, never loads the page again', () => {
  const p = open();
  for (const t of [sheet('https://fonts.example/css2'), sheet(`${HOME}icon.svg`, 'icon'), { tagName: 'IMG', src: `${HOME}a.png` }, p]) p.lose(t);
  assert.equal(p.reloads, 0);
});

test('the guard is first, Start waits for main.js, and the line is one plain line', () => {
  assert.ok(page.indexOf('id="boot-guard"') < page.indexOf('rel="stylesheet"') && page.indexOf('id="boot-guard"') < page.indexOf('type="module"'));
  assert.match(page, /<button id="start"[^>]* disabled[^>]*>Getting ready<\/button>/);
  assert.match(page, /<p id="boot-failed"[^>]* role="alert" hidden>[^<]{20,110}<\/p>\s*<button id="start"/);
  const main = readFileSync(new URL('../../src/strength/main.ts', import.meta.url), 'utf8').trim().split('\n').slice(-3).join('\n');
  assert.match(main, /\$\('start'\)\.disabled = false[\s\S]*dataset\.ready = 'strength';[\s\S]*domestique:booted/, 'the last thing it does');
});

test('the check loses a file of every kind in the gate, and in parts every file', () => {
  const files = ['theme.css?v=1', 'week.css?v=1', 'src/strength/main.js', 'src/apps/from.js', 'src/home/follow.js', ...Array.from({ length: 200 }, (_, i) => `src/m${i}.js`)].map((f) => HOME + f);
  const some = pick(files, page);
  assert.equal(new Set(some).size, 12);
  for (const f of [...files.slice(0, 6), files.at(-1)]) assert.ok(some.includes(f), f);
  assert.deepEqual([1, 2, 3, 4].flatMap((n) => pick(files, page, { n, of: 4 })).sort(), [...files].sort());
});

test('a file that loads a moment behind the ready page is still counted as asked for; one never asked for is not', async () => {
  let hits = 0;
  setTimeout(() => { hits = 1; }, 60);
  assert.equal(await asked(() => hits, 2000), true, 'asked for 60 ms after the look began');
  assert.equal(await asked(() => 0, 120), false, 'never asked for: the check still fails');
});
