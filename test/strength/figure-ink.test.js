/**
 * The ink look only paints: same joints, same weights, same pace as the move.
 * Its stroke and its headband tails must say something true, or say nothing.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { jointsOf, repPhase, cardSvg, cardsOf, scene } from '../../src/strength/card.js';
import { len, sub, worn } from '../../src/strength/figure.js';
import { gearIn } from '../../src/strength/rig.js';
import { legParts, armParts, trunk, headParts, gripEnd } from '../../src/strength/anatomy.js';
import { inkSkin } from '../../src/strength/figure-ink.js';
import { wake, headband } from '../../src/strength/ink-cloth.js';
import { GRIPS, gripOf } from '../../src/strength/grips.js';
import { closeup, shows } from '../../src/strength/ink-closeups.js';
import { palmWords, feetWords } from '../../src/strength/ink-words.js';
import { teachingFor } from '../../src/strength/teaching/index.js';
import { stanceJoints } from '../../src/strength/ink-stance.js';
import { angledView, angledSvg, ANGLED_H, STAND } from '../../src/strength/angled.js';
import { camera } from '../../src/strength/solid.js';
import { placeWords } from '../../src/strength/arrow-words.js';
import { LOOK, setLook } from '../../src/strength/look.js';
import { wayIn, waySvg } from '../../src/strength/getin.js';

const woreAtFirst = worn();
setLook('flat'); // the plain look is what ink is held against here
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

/** Run f with the ink look on, then put the page's own look back. */
const inInk = (f) => { setLook('ink'); try { return f(); } finally { setLook('flat'); } };
const all = Object.values(MOVES);

test('one line says which look the page wears', () => {
  assert.ok(['flat', 'ink'].includes(LOOK));
  assert.equal(woreAtFirst, LOOK === 'ink' ? inkSkin : null);
  assert.equal(inInk(worn), inkSkin);
});

test('ink never moves a weight: every lift’s gear hangs where the plain look hangs it', () => {
  const gear = (m, t) => { const j = jointsOf(m, t); const h = m.hold(j, 'start', { loop: true }); return gearIn([...(worn() ? worn().gear(h, j, gripOf(m.id)) : h).near]).map((g) => [g.kind, ...g.at.map((x) => Math.round(x * 100))].join()).sort(); };
  for (const m of all) for (const t of [0, 0.5, 1]) assert.deepEqual(inInk(() => gear(m, t)), gear(m, t), `${m.id} at ${t}`);
});

test('a pressed dumbbell lies level, its end toward you; a rowed one runs the way the palms say', () => inInk(() => {
  const heads = (id, t) => { const m = MOVES[id]; const j = jointsOf(m, t); return worn().gear(m.hold(j, 'start', { loop: true }), j, gripOf(id)).near.filter((p) => p.k === 'poly' && p.pts.length === 4); };
  for (const id of ['db-bench', 'floor-press', 'incline-press']) for (const t of [0, 0.5, 1]) {
    for (const h of heads(id, t)) assert.ok(Math.abs(h.pts[0][1] - h.pts[1][1]) < 0.01, `${id} at ${t} is tipped`);
  }
  const [a, b] = heads('row', 0);
  assert.ok(Math.abs(a.pts[0][0] - b.pts[0][0]) > 15, 'palm in: the row’s dumbbell shows its length');
}));

test('the goal sits beside the part that has to reach it, and lights up when it does', () => inInk(() => {
  const marks = (id, t) => scene(MOVES[id], t, { mode: 'demo' }).filter((p) => p.k === 'line' && p.pts.length === 2 && (p.w === 2.6 || p.w === 3.4) && (p.c === 'cyan' || p.c === 'lime'));
  for (const id of ['curl', 'db-bench', 'row', 'incline-press', 'bodyweight-squat']) {
    assert.ok(marks(id, 0.5).length && marks(id, 0.5).every((p) => p.c === 'cyan'), `${id}: still to come`);
    assert.ok(marks(id, 1).length && marks(id, 1).every((p) => p.c === 'lime'), `${id}: there`);
  }
  const wrist = jointsOf(MOVES.curl, 1).near.wrist;
  for (const p of marks('curl', 1)) assert.ok(Math.min(...p.pts.map((q) => len(sub(q, wrist)))) < 16, 'the curl’s mark is at the hand');
}));

test('every lift, card and way in draws whole in ink, light enough to redraw each frame', () => inInk(() => {
  for (const m of all) {
    for (const card of cardsOf(m)) assert.doesNotMatch(cardSvg(m, card), /NaN|undefined/, `${m.id} ${card}`);
    const frame = cardSvg(m, 0.5, { mode: 'demo', sec: 0.7 });
    assert.doesNotMatch(frame, /NaN|undefined/, m.id);
    assert.ok(frame.length < 36000, `${m.id}: ${frame.length} characters a frame`);
    if (wayIn(m)) for (const at of [0, 0.5, 1]) assert.doesNotMatch(waySvg(m, at), /NaN|undefined/, `${m.id} way in ${at}`);
  }
}));

test('every lift says how it is held, in its own words, and its close-up shows that', () => {
  for (const m of all) {
    assert.ok(GRIPS[m.id], `${m.id} has no grip`);
    const own = JSON.stringify([m.setup, m.up, m.cards.start.say]);
    const { grip } = gripOf(m.id);
    if (/palms? (forward|up)\b/i.test(own)) assert.ok(grip === 'up' || gripOf(m.id).press === 'front', `${m.id}: ${grip}`);
    if (/palms? (down|facing you)\b/i.test(own)) assert.equal(grip, 'down', m.id);
    if (/palms? (in|facing in|face in|facing each other)\b/i.test(own)) assert.equal(grip, 'in', m.id);
    assert.equal(closeup(gripOf(m.id), [100, 100]).length > 0, shows(gripOf(m.id)), m.id);
  }
});

test('the words beside the ink pictures are the teaching’s own, and the hand drawn agrees with them', () => {
  for (const m of all) {
    const told = gripOf(m.id);
    const words = palmWords(m.id);
    if (shows(told)) assert.ok(words && teachingFor(m.id).grip.toLowerCase().includes(words.toLowerCase()), `${m.id}: "${words}"`);
    if (!shows(told)) continue;
    if (/each other/i.test(words)) assert.equal(told.grip, 'in', m.id);
    if (/floor/i.test(words)) assert.equal(told.grip, 'down', m.id);
    if (/feet/i.test(words)) assert.equal(told.press, 'feet', m.id);
    if (/forward|away/i.test(words)) assert.ok(told.grip === 'up' || told.press === 'front', m.id);
  }
  for (const id of ['bodyweight-squat', 'goblet-squat']) assert.equal(feetWords(id), teachingFor(id).cues[0].say, id);
});

test('an arrow’s words step off what is drawn, and hardly move where there is room', () => {
  const shaft = [{ k: 'line', pts: [[100, 60], [100, 100]], w: 6 }];
  const box = [110, 70, 30, 27];
  assert.ok(Math.hypot(...placeWords(box, shaft, []).map((v, i) => v - box[i])) < 5, 'room enough: it hardly moves');
  const wall = [{ k: 'line', pts: [[125, 20], [125, 170]], w: 8 }];
  const [x] = placeWords(box, shaft, wall);
  assert.ok(x >= 125 + 4 || x + 30 <= 125 - 4, `still on the wall, at ${x}`);
});

test('on a still, an arrow’s words are inside the frame, every lift', () => {
  for (const look of ['flat', 'ink']) {
    setLook(look);
    for (const m of all) for (const card of cardsOf(m)) {
      const P = scene(m, card, { mode: 'thumb' });
      for (const w of P.filter((p) => p.k === 'text' && p.c === 'cyan' && p.size === 15)) {
        const [x, y] = w.at;
        const wide = w.s.length * 15 * 0.62;
        assert.ok(x >= 5 && x + wide <= 195 && y <= 180, `${m.id} ${card}: "${w.s}" runs off the picture`);
      }
    }
  }
  setLook('flat');
});

test('the close-up shows only when asked for: before the set, never over a rep', () => inInk(() => {
  const words = (opts) => scene(MOVES.curl, 0, { mode: 'demo', ...opts }).filter((p) => p.k === 'text').map((p) => p.s);
  assert.ok(words({ grip: true }).includes('Palms face'));
  assert.ok(!words({}).includes('Palms face'));
}));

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

test('a set draws its rep once: the second time round is the same frames, and a change of lift or look is not mistaken for them', () => {
  const m = MOVES.curl; // 4 s a rep
  const frame = (move, sec) => cardSvg(move, repPhase(move.tempo, sec, move.starts), { mode: 'demo', sec });
  const one = inInk(() => {
    const first = frame(m, 0.7);
    assert.equal(first, frame(m, 4.7), 'the same moment, a rep later');
    assert.notEqual(first, frame(m, 0.9), 'and the rep still moves');
    assert.notEqual(first, frame(MOVES.row, 0.7));
    return first;
  });
  assert.notEqual(frame(m, 0.7), one, 'the plain look draws its own');
});

test('the bench press opens its elbows: the technique sheet’s points, both views from the same arm', () => {
  const m = MOVES['db-bench'];
  // how far down, wrist, elbow, elbow out, hand out, upper arm to torso (lift-technique/bench.md, Dec 25: 60° at the bottom)
  const sheet = [[1, [112, 106.8], [112, 133.8], 23.5, 23.5, 60], [0.75, [115.5, 98.4], [115.5, 124.4], 25.7, 18.2, 68], [0.5, [119, 90.1], [119, 114.8], 23.7, 12.8, 76], [0.25, [122.5, 81.7], [122.5, 106.6], 17.7, 7.4, 83], [0, [126, 73.3], [126, 100.2], 3.7, 2, 90]];
  for (const [t, wrist, elbow, eOut, hOut, deg] of sheet) {
    const j = jointsOf(m, t);
    assert.ok(len(sub(j.near.wrist, wrist)) < 0.3 && len(sub(j.near.elbow, elbow)) < 0.3, `${t}: ${j.near.wrist} ${j.near.elbow}`);
    assert.ok(Math.abs(j.near.z.elbow - eOut) < 0.3 && Math.abs(j.near.z.wrist - hOut) < 0.3, `${t}: how far out`);
    assert.ok(Math.abs((Math.acos((j.shoulder[0] - j.near.elbow[0]) / 28) * 180) / Math.PI - deg) < 1.5, `${t}: the angle to the torso`);
  }
});

test('from the feet: the same arm as the side view, arms and weights whole in the frame, and the chest is as green as its load', () => {
  const m = MOVES['db-bench'];
  const phase = (s) => Math.min(Math.max(1 - s, 0), 1); // one second up, then held
  const lit = (sec, more = {}, at = phase) => angledView(m, at(sec), { sec, phase, ...more }).filter((p) => p.c === 'work' && p.k === 'poly').map((p) => p.o);
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const prims = inInk(() => angledView(m, t, { sec: 0.5, phase }));
    // only the legs and the bench run out of the picture, at the bottom
    for (const p of prims.filter((q) => q.c !== 'rule')) for (const [x, y] of p.pts ?? []) assert.ok(x > 1 && x < 199 && y > 1 && (y < ANGLED_H - 1 || ['body', 'far', 'bg', 'panel'].includes(p.c)), `${t}: ${p.k} ${p.c} at ${x},${y}`);
    assert.doesNotMatch(angledSvg(m, t), /NaN|undefined/);
  }
  // the shoulders and arms stay off the chest: nothing drawn later covers the middle of either chest muscle
  const inside = ([x, y], P) => { let hit = false; P.forEach(([x1, y1], i) => { const [x2, y2] = P.at(i - 1); if ((y1 > y) !== (y2 > y) && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) hit = !hit; }); return hit; };
  for (let t = 0; t <= 1; t += 0.1) {
    const prims = angledView(m, t);
    for (const chest of prims.filter((p) => p.k === 'poly' && p.c === 'work')) {
      const mid = [0, 1].map((k) => chest.pts.reduce((a, p) => a + p[k], 0) / chest.pts.length);
      assert.ok(!prims.slice(prims.indexOf(chest) + 1).some((p) => p.k === 'poly' && p.c !== 'work' && inside(mid, p.pts)), `${t.toFixed(1)}: the chest is covered`);
    }
  }
  // the marks turn lime where the weight has arrived, and nowhere else
  const marks = (t) => angledView(m, t).filter((p) => p.k === 'line' && p.c !== 'rule').map((p) => p.c);
  assert.deepEqual([marks(0), marks(1)], [['cyan', 'cyan'], ['lime', 'lime']]);
  // the load follows the arm: it builds through the whole lowering, is greatest at the bottom and early in the push, and never goes out
  const glows = Array.from({ length: 31 }, (_, i) => Math.max(...lit(i / 10, { phase: (s) => (s < 2 ? s / 2 : Math.max(3 - s, 0)) }, (s) => (s < 2 ? s / 2 : Math.max(3 - s, 0)))));
  for (let i = 3; i <= 20; i++) assert.ok(glows[i] > glows[i - 1], `lowering, ${i / 10} s: brighter than just before`);
  assert.ok(Math.max(...glows.slice(18, 25)) > 0.9 && Math.max(...glows) === Math.max(...glows.slice(18, 25)), 'brightest around the bottom');
  assert.ok(glows[30] < 0.45 && glows[30] > 0.3, 'dim at the top, never off');
  assert.ok(glows.every((g, i) => i === 0 || Math.abs(g - glows[i - 1]) < 0.16), 'and it never jumps');
  // no flash: a thirtieth of a second never changes it by much
  for (let s = 0; s < 3; s += 1 / 30) assert.ok(Math.abs(Math.max(...lit(s)) - Math.max(...lit(s + 1 / 30))) < 0.06, `a jump at ${s}`);
  assert.equal(angledSvg(MOVES.curl, 0.5), '', 'a lift that has not asked for it has none');
  // the shorts have one straight waistband, never two humps
  const band = angledView(m, 0).filter((p) => p.c === 'kit' && p.k === 'poly' && Math.max(...p.pts.map(([x]) => x)) - Math.min(...p.pts.map(([x]) => x)) > 24).at(-1);
  const [l, r, up] = [Math.min(...band.pts.map(([x]) => x)), Math.max(...band.pts.map(([x]) => x)), Math.min(...band.pts.map(([, y]) => y))];
  assert.ok([l, r].every((e) => band.pts.some(([x, y]) => Math.abs(x - e) < 2 && y - up < 2)), 'the waistband is level: its ends are as high as its middle');
  // empty hands rest where they are told, one shape with the arm, and no dumbbell is drawn
  const rest = (o) => ({ shoulder: [126, 128, o * 20], elbow: [104, 132, o * 32], wrist: [98, 117, o * 10], tip: [94, 117, 0] });
  const bare = angledView(m, 0, { arms: rest, only: 'body' });
  assert.ok(!bare.some((p) => p.c === 'panel' || p.c === 'rule'), 'no plates, no bench');
  // the camera: nearer is bigger, higher is higher, the lifter's left is on your right
  const cam = camera(STAND);
  assert.ok(cam.size([39, 137, 0]) > cam.size([140, 126, 0]) && cam.at([100, 80, 0])[1] < cam.at([100, 130, 0])[1] && cam.at([100, 100, 20])[0] > cam.at([100, 100, -20])[0]);
});

test('a lifter at rest is still: the same picture every time, tails tucked when lying back', () => inInk(() => {
  const m = MOVES['bodyweight-squat'];
  assert.equal(cardSvg(m, 0, { mode: 'demo' }), cardSvg(m, 0, { mode: 'demo' }));
  assert.equal(headband(() => jointsOf(MOVES['db-bench'], 0), 0).over.length, 1, 'on the bench: the band and nothing behind it');
}));

test('a squat’s stance from the front: feet about shoulder width, each knee out over its toes, before the set only', () => inInk(() => {
  const j = stanceJoints('bodyweight-squat');
  const [feet, shoulders] = [j.near.ankle[0] - j.far.ankle[0], j.near.shoulder[0] - j.far.shoulder[0] + 12]; // the joint sits 6 in from the shoulder's edge
  assert.ok(Math.abs(feet - shoulders) < 6, 'feet about as wide as the shoulders');
  assert.ok(j.near.knee[0] >= j.near.ankle[0] && j.near.knee[0] <= j.near.toe[0], 'the knee is between ankle and toes, not caving in');
  assert.ok(Math.abs(j.near.hip[1] - j.near.knee[1]) < 6, 'hips about level with the knees');
  const h = stanceJoints('rdl');
  assert.ok(Math.abs(h.near.ankle[0] - h.near.hip[0]) < 2, 'a hinge: feet under the hips');
  const words = (id, opts) => scene(MOVES[id], 0, { mode: 'demo', ...opts }).filter((p) => p.k === 'text').map((p) => p.s);
  for (const id of ['bodyweight-squat', 'goblet-squat']) assert.ok(words(id, { grip: true }).includes('Feet about') && !words(id).includes('Feet about'), id);
  assert.ok(words('rdl', { grip: true }).includes('Palms face you'));
}));
