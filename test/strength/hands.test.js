/**
 * Hands that look like hands, in every frame: a wrist in line with its forearm, and one hand that opens and closes but
 * never turns into another drawing. The owner's catches on the goblet squat, held by code (tools/strength/hands.mjs).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { jointsOf, scene, repPhase } from '../../src/strength/card.js';
import { worn } from '../../src/strength/figure.js';
import { setLook, LOOK } from '../../src/strength/look.js';
import { gripOf } from '../../src/strength/grips.js';
import { wayIn, wayScene } from '../../src/strength/getin.js';
import { fromStart } from '../../src/strength/leadin.js';
import { handParts } from '../../src/strength/ink-hands.js';
import { faults, judge, read as readAt } from '../../tools/strength/hands.mjs';

test('no lift bends a wrist or changes a hand between two frames, in its rep or on the way in', () => {
  setLook('ink');
  try {
    assert.deepEqual(Object.values(MOVES).flatMap(faults).map((f) => `${f.lift} ${f.where}, ${f.side} hand, ${f.sec} s: ${f.what} ${f.by}`), []);
  } finally { setLook(LOOK); }
});

test('planted: a hand bent off its forearm, one that swells, one that turns into another', () => {
  const [elbow, wrist] = [[0, 0], [27, 0]];
  const hand = (deg, k = 1) => [[0, -3], [12, -4], [12, 4], [0, 3]].map(([x, y]) => { const a = (deg * Math.PI) / 180; return [27 + (x * Math.cos(a) - y * Math.sin(a)) * k, (x * Math.sin(a) + y * Math.cos(a)) * k]; });
  const read = (ring) => readAt(ring, elbow, wrist);
  const straight = read(hand(0));
  assert.deepEqual(judge(straight, straight), []);
  assert.equal(judge(read(hand(60)))[0][0], 'bend');
  assert.ok(judge(read(hand(0, 1.2)), straight).some(([w]) => w === 'size'));
  assert.ok(judge(read(hand(25)), straight).some(([w]) => w === 'move'));
});

test('a closed hand shows four fingers and a thumb, or the handle’s end and a thumb', () => {
  setLook('ink');
  for (const m of Object.values(MOVES)) {
    const g = gripOf(m.id);
    const j = jointsOf(m, 0.5);
    // from the front another module draws the hand; the one-leg deadlift holds its weight in the far hand
    if (j.view === 'front' || g.facing || m.id === 'sl-rdl' || ['flat', 'open'].includes(g.grip)) continue;
    const { on } = handParts(j, 'near', { ...g, load: worn().gear(m.hold(j, 'start', { loop: true }), j, g).near });
    const thumb = on.filter((p) => p.k === 'line' && p.c === 'body').length;
    const gaps = on.filter((p) => p.k !== 'line' && p.k !== 'circle' && p.c === 'bg').length;
    assert.equal(thumb, 1, `${m.id}: a thumb`);
    assert.ok(gaps === 3 || on.some((p) => p.k === 'circle'), `${m.id}: ${gaps} lines between the fingers`);
  }
  setLook(LOOK);
});

test('the target muscle is there from the first frame, strongest where it works hardest, always the one hue', () => {
  setLook('ink');
  try {
    for (const m of Object.values(MOVES)) {
      const strong = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => {
        const P = scene(m, t).filter((p) => p.works);
        assert.ok(P.length, `${m.id} at ${t}: no muscle shown`);
        for (const p of P) assert.ok(['idle', 'work'].includes(p.c), `${m.id} at ${t}: ${p.works} is ${p.c}`); // no other color, and no night under it
        assert.ok(P.some((p) => p.c === 'idle' && (p.o ?? 1) >= 0.2), `${m.id} at ${t}: the place is not plainly there`); // a wash of the hue, close to the skin at rest (muscle-hue.js)
        return Math.max(...P.filter((p) => p.c === 'work').map((p) => p.o ?? 1));
      });
      assert.ok(Math.max(...strong) > 0.75, `${m.id}: never at its full ${strong}`);
    }
  } finally { setLook(LOOK); }
});

test('the target muscle is marked on the whole way in too, and meets the rep at the same strength', () => {
  setLook('ink');
  try {
    for (const m of Object.values(MOVES)) for (const w of [m, fromStart(m)]) {
      const n = w && wayIn(w) ? wayIn(w).length - 1 : -1;
      if (n < 0 || jointsOf(m, 0).view === 'front') continue;
      const first = scene(m, 0).filter((p) => p.works && p.c === 'work');
      for (let k = 0; k <= n; k++) assert.ok(wayScene(w, k).some((p) => p.works && p.c === 'idle'), `${m.id}, step ${k}: no muscle marked`);
      const end = wayScene(w, n).filter((p) => p.works && p.c === 'work');
      for (const p of end) assert.ok(Math.abs((p.o ?? 1) - (first.find((q) => q.works === p.works)?.o ?? 1)) < 0.02, `${m.id}: ${p.works} jumps as the rep starts`);
    }
  } finally { setLook(LOOK); }
});
