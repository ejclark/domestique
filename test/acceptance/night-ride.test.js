/**
 * The night riders behind the bike coach's opening page (docs/night-riders.md). A rider's questions, answers in each test's name:
 * "Where is Start?", "Is it slow?", "Is anything behind my numbers?", "I asked for less motion" and "Whose pictures are these?"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { TURNS, afterTurn, filmFor, mayMove, move } from '../../src/night-ride.js';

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
  assert.match(read('src/night-ride.js'), /addEventListener\('load', go/);
  for (const [f, most] of [['phone.webp', 75_000], ['wide.webp', 130_000], ['phone.mp4', 220_000], ['wide.mp4', 450_000]]) assert.ok(statSync(at(`icons/night-ride/${f}`)).size < most, f);
});

test('is anything behind my numbers on a ride, a demo, after a ride or in the menu? No, and by day there is no scene', () => {
  assert.match(css, /^\s*\.night-ride \{ display: none; \}/);
  for (const m of css.match(/:root[^{]+\{/g)) for (const part of ['[data-theme="night"]', '[data-page]', '[data-finish]', '[data-riding="true"]']) assert.ok(m.includes(part), `${part} in ${m}`);
});

test('I asked for less motion, save data or ride far from a mast: I get the still', () => {
  assert.equal(mayMove(), true);
  assert.equal(mayMove({ reduce: true }), false);
  assert.equal(mayMove({ saveData: true }), false);
  for (const line of ['slow-2g', '2g', '3g']) assert.equal(mayMove({ line }), false, line);
  assert.equal(filmFor(false), 'icons/night-ride/phone.mp4');
  assert.equal(filmFor(true), 'icons/night-ride/wide.mp4');
});

/** A page just big enough for move(): what the scene shows, and what became of the film. */
function page({ shown = true, reduce = false, wide = false, connection } = {}) {
  const heard = {}, did = [], watch = [], scene = { display: shown ? 'block' : 'none', kids: [], append: (k) => scene.kids.push(k) };
  const film = { dataset: {}, addEventListener: (n, f) => { heard[n] = f; }, play: () => (did.push('play'), Promise.resolve()), pause: () => did.push('pause'), removeAttribute: (a) => did.push(`no ${a}`), load: () => did.push('load'), remove: () => did.push('gone') };
  const win = {
    document: { body: {}, querySelector: () => scene, createElement: () => film }, navigator: { connection },
    getComputedStyle: () => ({ display: scene.display }), matchMedia: (q) => ({ matches: q.includes('reduced') ? reduce : wide }),
    MutationObserver: class { constructor(f) { this.f = f; watch.push(this); } observe() { this.on = true; } disconnect() { this.on = false; } },
  };
  return { win, scene, film, heard, did, change: () => watch.forEach((w) => w.on && w.f()) };
}

test('it goes round twice and rests; a ride takes the film away for good', () => {
  const p = page();
  assert.equal(move(p.win), p.film);
  assert.equal(p.film.src, 'icons/night-ride/phone.mp4');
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

test('no film is fetched where the scene does not show or may not move', () => {
  for (const o of [{ shown: false }, { reduce: true }, { connection: { saveData: true } }, { connection: { effectiveType: '3g' } }]) {
    const p = page(o);
    assert.equal(move(p.win), null, JSON.stringify(o));
    assert.equal(p.scene.kids.length, 0);
  }
  assert.equal(move(page({ wide: true }).win).src, 'icons/night-ride/wide.mp4');
});

test('whose pictures are these? The credits stand in docs/night-riders.md, and the page behind the menu leads there', () => {
  const doc = read('docs/night-riders.md');
  for (const who of ['ESO/S. Brunier', 'PlantCatalog', 'mozzarellaARC', 'Bretton Wade']) assert.ok(doc.includes(who), who);
  assert.match(html, /<footer data-in="menu build">[^\n]*night-riders\.md/);
});
