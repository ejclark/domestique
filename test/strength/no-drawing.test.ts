/** "Why is the old drawing still there?" The flat figure is only a thing to measure a lift by (card.ts, film.ts, getin.ts, passage.ts): no page can show it, and the 3D lifter stands wherever one is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { MOVES, moveFor } from '../../src/strength/technique.ts';
import { cardSvg } from '../../src/strength/card.ts';
import { waySvg } from '../../src/strength/getin.ts';
import { angledSvg } from '../../src/strength/angled.ts';
import { filmOf } from '../../src/strength/film.ts';
import { GEAR, gearSvg } from '../../src/strength/gear.ts';
import { stillPic, nearPic, frame } from '../../src/strength/stills.ts';
import { standIn, wrongIn } from '../../src/strength/how-pics.ts';
import { partFilm, AVOID_AT } from '../../src/strength/part-film.ts';
import { faults } from '../../tools/e2e/lift-screens.mts';

const SRC = new URL('../../src/', import.meta.url), files = readdirSync(SRC, { recursive: true }).map(String).filter((f) => f.endsWith('.ts') && !f.startsWith('lifter3d')).map((f) => [f, readFileSync(new URL(f, SRC), 'utf8')]);
const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
/** Whoever writes to a page. */
const WRITES = /\b(innerHTML|outerHTML|insertAdjacentHTML|srcdoc|setHTMLUnsafe|parseFromString)\b/;
/** What makes the drawing, or a film of it. */
const DRAWS = /\b(cardSvg|waySvg|wayScene|angledView|angledSvg|toSvg)\b|\b(film|f|down|lesson)\.svg\b|\bget svg\b|putDown\([^)]*\)\.svg/;

test('no file that writes to a page can draw the old figure', () => {
  const pages = files.filter(([, t]) => WRITES.test(code(t))); assert.ok(pages.length > 20);
  for (const [f, t] of pages) assert.doesNotMatch(code(t), DRAWS, f);
  assert.match("host.innerHTML = cardSvg(move, 1)", DRAWS, 'and this check would see one'); assert.match('host.innerHTML = film.svg(t)', DRAWS);
});
test('what a page asks for a lift is a picture of the 3D lifter, or his name: never a line of the drawing', () => {
  for (const id of Object.keys(MOVES)) { const m = moveFor(id); for (const html of [stillPic(m), nearPic(m), frame(m), standIn(m, 0.2), standIn(m, 0.9), wrongIn(m)].filter(Boolean)) assert.doesNotMatch(html, /data-drawn|<(path|line|polyline|polygon|circle|ellipse)/, id); assert.equal((partFilm(id, AVOID_AT, { ask: { rounds: () => null, lesson: () => null } }) as { sec: number, svg?: unknown }).svg, undefined, id); }
  const ways = gearSvg(GEAR.find((g) => g.id === 'leg-positions')); assert.match(ways, /<image href="[^"]*leg-extension-start\.webp"[\s\S]*<image href="[^"]*leg-curl-[\w-]+\.webp"/, 'the two ways to use the leg attachment, with him on it');
});
test('the drawing carries a mark, so a browser finds it wherever it is, and says so (tools/e2e/lift-screens.mts)', () => {
  const m = moveFor('row'), press = moveFor('db-bench');
  for (const svg of [cardSvg(m, 1, {}), waySvg(moveFor('split-squat'), 0), filmOf('row').svg(1), angledSvg(press, 0.5)]) assert.match(svg, /<svg class="st-fig[^>]* data-drawn="1"/);
  const look = { asked: [], words: [], buttons: [], screen: 'rest', steps: [], avoid: [], onto: [], under: [], twice: [], cut: [], say: '', foot: '', left: 0, right: 0 };
  assert.ok(faults({ ...look, old: 1 }).some((f) => /old drawing/.test(f))); assert.ok(!faults({ ...look, old: 0 }).some((f) => /old drawing/.test(f)));
});
