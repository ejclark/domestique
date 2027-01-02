/**
 * The night riders behind the bike coach's opening page (docs/night-riders.md). A rider's questions, answers in each test's name:
 * "Where is Start?", "Is it slow?", "Is anything behind my numbers?", "I asked for less motion" and "Whose pictures are these?"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { FILM, TURNS, afterTurn, mayMove, move } from '../../src/night-ride.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const at = (f) => new URL(`../../${f}`, import.meta.url), read = (f) => readFileSync(at(f), 'utf8');
const html = read('ride.html'), css = read('night-ride.css').replace(/\/\*[\s\S]*?\*\//g, '');
const scene = html.match(/<div class="night-ride"[\s\S]*?<\/div>/)?.[0] ?? '';

test('where is Start? In front: the scene says nothing, takes no tap, and rests after under five seconds', () => {
  assert.match(scene, /aria-hidden="true"/);
  assert.match(scene, /alt=""/);
  assert.match(css, /\.night-ride \{ display: block; position: fixed;[^}]*z-index: -1;[^}]*pointer-events: none/);
  assert.doesNotMatch(css, /#start/, 'Start keeps the look it has');
  assert.match(css, /\(max-height: 599px\)[^{]*\(max-height: 719px\)[^{]*\{ \.night-ride \{ display: none !important/, 'no riders behind words on a short screen');
  assert.equal(TURNS, 2);
  assert.deepEqual([1, 2, 3].map(afterTurn), ['again', 'rest', 'rest']);
  assert.ok(TURNS * (55 / 24) < 5, 'longer would need a pause button');
});

test('is it slow? No: the still comes last and is light, and the film waits for the whole page', () => {
  assert.match(scene, /loading="lazy"/);
  assert.match(scene, /fetchpriority="low"/);
  assert.doesNotMatch(html, /preload[^>]*night-ride|<video[^>]*night-ride/);
  assert.match(read('src/night-ride.ts'), /addEventListener\('load', go/);
  for (const [f, most] of [['phone.webp', 75_000], ['wide.webp', 130_000], ['wide.mp4', 450_000]] as const) assert.ok(statSync(at(`icons/night-ride/${f}`)).size < most, f);
});

test('is anything behind my numbers on a ride, a demo, after a ride or in the menu? No, and by day there is no scene', () => {
  assert.match(css, /^\s*\.night-ride \{ display: none; \}/);
  for (const m of css.match(/:root[^{]+\{/g)) for (const part of ['[data-theme="night"]', 'body[data-entry]', '[data-page]', '[data-finish]', '[data-riding="true"]']) assert.ok(m.includes(part), `${part} in ${m}`);
});

test('I asked for less motion, save data or ride far from a mast: I get the still', () => {
  assert.equal(mayMove(), true);
  assert.equal(mayMove({ reduce: true }), false);
  assert.equal(mayMove({ saveData: true }), false);
  for (const line of ['slow-2g', '2g', '3g']) assert.equal(mayMove({ line }), false, line);
});

/** A page just big enough for move(): what the scene shows, and what became of the film. */
function page({ shown = true, reduce = false, wide = true, connection }: { shown?: boolean; reduce?: boolean; wide?: boolean; connection?: any } = {}) {
  const heard: Loose = {}, did = [], watch = [], scene = { display: shown ? 'block' : 'none', kids: [], append: (k) => scene.kids.push(k) };
  const film: { dataset: Record<string, string>; src?: string; muted?: boolean; addEventListener(n: string, f: () => void): void; play(): Promise<void>; pause(): void; removeAttribute(a: string): void; load(): void; remove(): void } = { dataset: {}, addEventListener: (n, f) => { heard[n] = f; }, play: () => (did.push('play'), Promise.resolve()), pause: () => did.push('pause'), removeAttribute: (a) => did.push(`no ${a}`), load: () => did.push('load'), remove: () => did.push('gone') };
  const win: Window = madeUp({
    document: { body: {}, querySelector: () => scene, createElement: () => film }, navigator: { connection },
    getComputedStyle: () => ({ display: scene.display }), matchMedia: (q) => ({ matches: q.includes('reduced') ? reduce : wide }),
    MutationObserver: class {
  declare f: any; declare on: boolean; constructor(f) { this.f = f; watch.push(this); } observe() { this.on = true; } disconnect() { this.on = false; } },
  });
  return { win, scene, film, heard, did, change: () => watch.forEach((w) => w.on && w.f()) };
}

test('it goes round twice and rests; a ride takes the film away for good', () => {
  const p = page();
  assert.equal(move(p.win), p.film);
  assert.equal(p.film.src, FILM);
  assert.equal(p.film.muted, true);
  p.heard.playing();
  assert.equal(p.film.dataset.on, 'true');
  p.heard.ended();
  p.heard.ended();
  assert.deepEqual(p.did, ['play', 'play']);
  p.change();
  assert.deepEqual(p.did, ['play', 'play'], 'still on the opening page: nothing happens');
  p.scene.display = 'none';
  p.change();
  p.change();
  assert.deepEqual(p.did.slice(2), ['pause', 'no src', 'load', 'gone']);
});

test('no film is fetched on a phone, or where the scene does not show or may not move', () => {
  for (const o of [{ wide: false }, { shown: false }, { reduce: true }, { connection: { saveData: true } }, { connection: { effectiveType: '3g' } }]) {
    const p = page(o);
    assert.equal(move(p.win), null, JSON.stringify(o));
    assert.equal(p.scene.kids.length, 0);
  }
});

test('whose pictures are these? The credits stand in docs/night-riders.md, and Why Domestique leads there', () => {
  const doc = read('docs/night-riders.md');
  for (const who of ['ESO/S. Brunier', 'PlantCatalog', 'mozzarellaARC', 'Bretton Wade']) assert.ok(doc.includes(who), who);
  assert.match(html, /<details id="why"[\s\S]*?night-riders\.md[\s\S]*?<\/details>/);
});
