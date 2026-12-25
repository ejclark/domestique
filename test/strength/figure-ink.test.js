/**
 * The ink look only paints: same joints, same weights, same pace as the move.
 * Its stroke and its headband tails must say something true, or say nothing.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { jointsOf, repPhase } from '../../src/strength/card.js';
import { len, sub } from '../../src/strength/figure.js';
import { legParts, armParts, trunk, headParts, gripEnd } from '../../src/strength/anatomy.js';
import { inkFigure, inkSvg, wake, headband, palmsForward } from '../../src/strength/figure-ink.js';

const at = (m) => (s) => jointsOf(m, repPhase(m.tempo, s, m.starts));
const inside = (p, ring) => ring.reduce((hit, a, i) => { const b = ring[(i + 1) % ring.length]; return (a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0] ? !hit : hit; }, false);
const side = Object.values(MOVES).filter((m) => m.cards.start.view !== 'front');

test('every joint of every side-on lift sits inside the part drawn round it', () => {
  for (const m of side) for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const j = jointsOf(m, t);
    for (const s of ['near', 'far']) {
      const [L, A] = [legParts(j, s), armParts(j, s)];
      const why = `${m.id} at ${t}, ${s}`;
      assert.ok(inside(j.hip, L.thigh) && inside(j[s].knee, L.thigh), `${why}: thigh`);
      assert.ok(inside(j[s].knee, L.shin), `${why}: shin`);
      assert.ok(inside(j.shoulder, A.upper) && inside(j[s].elbow, A.upper), `${why}: upper arm`);
      assert.ok(inside(j[s].elbow, A.fore), `${why}: forearm`);
      assert.deepEqual(gripEnd(j, s).handle, j[s].wrist, `${why}: the handle stays where the weight hangs`);
    }
    assert.ok(inside(j.mid, trunk(j).outline), `${m.id} at ${t}: trunk`);
    assert.ok(inside(j.head, headParts(j).skull), `${m.id} at ${t}: head`);
  }
});

test('the ink figure draws the move’s own weight, unmoved', () => {
  const m = MOVES.curl;
  const load = (j) => m.hold(j, 'start', { loop: true });
  for (const sec of [0, 0.5, 1.2, 2.5]) {
    const heads = load(at(m)(sec)).near.filter((p) => p.k === 'poly').map((p) => JSON.stringify(p.pts));
    const drawn = inkFigure({ jointsAt: at(m), sec, load, works: ['biceps'] }).filter((p) => p.k === 'poly').map((p) => JSON.stringify(p.pts));
    for (const h of heads) assert.ok(drawn.includes(h), `weight moved at ${sec}`);
  }
});

test('the stroke is where the weight just was: below it going up, above it coming down, gone at a hold', () => {
  const m = MOVES.curl; // up 1 s, hold 0.5 s, down 2 s, hold 0.5 s
  const wrist = (s) => at(m)(s).near.wrist;
  const midY = (sec) => { const ys = wake(wrist, sec).flatMap((p) => p.pts.map((q) => q[1])); return ys.reduce((a, b) => a + b, 0) / ys.length; };
  assert.ok(midY(0.5) > wrist(0.5)[1] + 2, 'lifting: the stroke hangs below');
  assert.ok(midY(2.5) < wrist(2.5)[1] - 2, 'lowering: the stroke is above');
  assert.deepEqual(wake(() => [100, 100], 1), [], 'no movement, no stroke');
});

test('headband tails follow the head: up as a squat drops, down as it rises, the same when the head is still', () => {
  const tip = (ja, sec) => { const ys = headband(ja, sec).over[1].pts.map((p) => p[1]); const knot = headParts(ja(sec)).knot[1]; return Math.max(...ys) - knot; };
  const sq = at(MOVES['bodyweight-squat']); // down 2 s, hold, up 1 s
  const still = tip(() => sq(1), 1);
  assert.ok(tip(sq, 1) < still - 3, 'dropping: the tails float up');
  assert.ok(tip(sq, 3) > still + 1, 'rising: the tails are dragged long');
  const curl = at(MOVES.curl);
  assert.ok(Math.abs(tip(curl, 0.5) - tip(() => curl(0), 0.5)) < 0.01, 'a curl keeps the head still, so the tails claim nothing');
});

test('the same moment draws the same picture, light enough to redraw each frame', () => {
  const m = MOVES.curl;
  const draw = () => inkFigure({ jointsAt: at(m), sec: 0.5, load: (j) => m.hold(j, 'start', { loop: true }), works: ['biceps'] }).map(inkSvg).join('');
  assert.equal(draw(), draw());
  assert.ok(draw().length < 24000, `${draw().length} characters a frame`);
  assert.doesNotMatch(draw() + palmsForward([150, 128]).map(inkSvg).join(''), /NaN|undefined/);
});
