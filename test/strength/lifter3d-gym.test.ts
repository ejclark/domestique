/** The gym round the 3D lifter: the bench is a machine that could really stand in each notch, and the dumbbells are the size they weigh. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as DRAWN from '../../src/strength/gear-draw.ts';
import { weigh } from '../../tools/lifter3d/weigh.mts';
import { BENCH, BACK_NOTCHES, SEAT_NOTCHES, pads } from '../../src/lifter3d/bench.ts';
import { bellSize, HANDLE } from '../../src/lifter3d/gear.ts';
import { prop, rungs, moving } from '../../src/lifter3d/bench-frame.ts';
import { SETTINGS, SLOTS, DIAL, stackFor, twoWays } from '../../src/lifter3d/dial-stack.ts';
import { LOOKS, LOOK } from '../../src/lifter3d/looks.ts';
import { sub, len } from '../../src/lifter3d/maths.ts';
import { frames, options } from '../../tools/lifter3d/film.mts';
import { madeUp } from '../../tools/types/made-up.mts';

/** A place for a plate. at: how far out it starts, written on it as dial-stack.ts loads. */
type Slot = (typeof SLOTS)[number] & { at?: number };

test('each prop under the bench keeps its length and stands on its own rung in every notch, between the feet', () => {
  for (const [name, list] of [['back', BACK_NOTCHES], ['seat', SEAT_NOTCHES]] as const) {
    const all = list.map((d) => prop(name, pads(name === 'back' ? { incline: d } : { seat: d })[name])), long = len(sub(all[0].foot, all[0].top));
    for (const p of all) { assert.ok(Math.abs(len(sub(p.foot, p.top)) - long) < 1e-3, `${name} prop changes length`); assert.ok(p.foot[0] > -0.3 && p.foot[0] < 0.84 && p.top[1] > p.foot[1] + 0.04, `${name} prop off the frame`); }
    const x = rungs(name).map((r) => r[0]).sort((a, b) => a - b); for (let i = 1; i < x.length; i++) assert.ok(x[i] - x[i - 1] > 0.012, `${name} rungs ${x[i] - x[i - 1]} m apart: no room for a pin`);
  }
});
test('changing a notch lifts the pin out, along and down into the next one, and the pad only tips as far as that takes', () => {
  for (const [name, from, to] of [['seat', -15, 0], ['seat', 0, 10], ['seat', 10, 20], ['back', 0, 15], ['back', 30, 45], ['back', 75, 85], ['back', 85, 0]] as const) {
    const long = len(sub(...(['foot', 'top'].map((k) => moving(name, from, to, 0)[k]) as [number[], number[]]))), way = Array.from({ length: 41 }, (_, i) => moving(name, from, to, i / 40));
    assert.ok(Math.abs(way[0].deg - from) < 0.05 && Math.abs(way[40].deg - to) < 0.05, `${name} ${from} to ${to} ends at ${way[40].deg}`);
    for (const p of way) assert.ok(Math.abs(len(sub(p.foot, p.top)) - long) < 1e-6 && p.deg > Math.min(from, to) - 1 && p.deg < Math.max(from, to) + 9, `${name} ${from} to ${to}: ${p.deg}`);
  }
});
test('the bench has the notches the drawings have, and showing a lift stays a small download', () => {
  assert.deepEqual([BACK_NOTCHES, SEAT_NOTCHES], [DRAWN.BACK_NOTCHES, DRAWN.SEAT_NOTCHES]);
  const { all, files } = weigh(); assert.ok(all < 592, // 560 until he got his tank: 20 KB of cloth and 5 of code; 3 more so that its straps stay on his trunk; 2 so that a knee and an elbow don't roll near straight; 2 for the light in a stretched muscle
     `${Math.round(all)} KB in ${files} files: something heavy came along`);
});
test('the bench keeps to the published size', () => { assert.ok(Math.abs(BENCH.back + BENCH.seat + BENCH.gap - BENCH.long) < 0.02); assert.ok(BENCH.top > 0.42 && BENCH.top < 0.44); });
test('a dumbbell grows with its weight, and the head clears the hand', () => {
  let was = { r: 0, half: 0 }; for (const lb of [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60]) { const s = bellSize(lb); assert.ok(s.r > was.r && s.half >= was.half, `${lb} lb`); assert.ok(s.half - HANDLE.clear > 0.04 && s.r > HANDLE.r * 2); was = s; }
  assert.ok(Math.abs(bellSize(25).half * 2 - 13 * 0.0254) < 1e-6);
});
test('the dialed kind picks up exactly the plates that make the weight, and stays as long as it is', () => {
  for (const lb of SETTINGS) { const k = stackFor(lb); assert.equal(k.sum, lb); assert.equal(k.lb, lb); } assert.equal(SETTINGS.length, 15);
  assert.deepEqual(stackFor(5).on, [false, false, false, false, false]); assert.deepEqual(stackFor(52.5).on, [true, true, true, true, true]); assert.deepEqual(stackFor(25).on, [true, false, false, true, false]);
  assert.equal(stackFor(26).lb, 25); 
  for (let i = 1; i < SLOTS.length; i++) assert.ok(SLOTS[i].r < SLOTS[i - 1].r && SLOTS[i].lb <= SLOTS[i - 1].lb && SLOTS[i].thick <= SLOTS[i - 1].thick + 0.002, 'the plates taper toward the end');
  let at = DIAL.clear; for (const s of SLOTS as Slot[]) { assert.ok(s.at - at > 0.003, 'no gap between two plates'); at = s.at + s.thick; } assert.ok(at < DIAL.half - DIAL.knob);
  assert.ok(DIAL.r > bellSize(25).r * 1.4, 'its head is wider than a round one of the same weight'); assert.ok(DIAL.half * 2 < 0.43, 'no longer than published');
});
test('every look has all its parts, on a dark base, and none changes the green', () => {
  assert.ok(LOOKS[LOOK]); const light = (c) => Math.max(c >> 16, (c >> 8) & 255, c & 255);
  for (const [n, l] of Object.entries<{ back: { mid: number, edge: number }, body?: Record<string, number> }>(LOOKS)) { for (const k of ['back', 'floor', 'key', 'rims', 'sky', 'room', 'gear']) assert.ok(l[k], `${n} ${k}`); assert.ok(light(l.back.edge) < 0x30 && light(l.back.mid) < 0x70, `${n} is not dark`); assert.ok(!l.body?.work && !l.body?.red); }
});
test('no maker is named in the gym', () => { for (const f of ['gear', 'bench-frame', 'looks', 'light', 'shapes', 'bench', 'dial-bell', 'dial-stack']) assert.doesNotMatch(readFileSync(new URL(`../../src/lifter3d/${f}.ts`, import.meta.url), 'utf8'), /nighthawk|bowflex|rogue|repfitness|selecttech/i); });
test('the film tool draws a frame that comes back only once', () => {
  const f = frames(0, 2, 30, 0.5); assert.equal(f.n, 60); assert.equal(f.draw.length, 15); assert.equal(f.uses[20], 5); assert.equal(frames(0, 2, 30).draw.length, 60);
  assert.deepEqual(options(['a.mp4', '--draft', 'p', '--loop', '4.3']), { rest: ['a.mp4', 'p'], flags: { draft: true, loop: 4.3 } });
});

test('one weight a lift: the number on the ends, the plates and the words under the name agree, in every lift, whatever is set', async (t) => {
  const drawn = []; const pen = new Proxy({}, { get: (_, k) => (k === 'fillText' ? (w) => drawn.push(w) : () => {}), set: () => true }); globalThis.document = madeUp({ createElement: (): HTMLCanvasElement => madeUp({ getContext: () => pen }) }); t.after(() => { delete globalThis.document; });
  const [{ oneWeight }, { makeBell }, { makeGear }, { loadLifts }, T] = await Promise.all(['weight', 'gear', 'lifts/gear', 'lifts/index', 'vendor/three.js'].map((f) => import(`../../src/lifter3d/${f}${f.endsWith('.js') ? '' : '.ts'}`)));
  const m = new T.MeshStandardMaterial(), paint = { plate: m, dark: m, grip: m, bright: m }, { stackFor } = await import('../../src/lifter3d/dial-stack.ts');
  let seen = 0; for (const id of ids()) {
    const lift = (await loadLifts([id]).catch(() => ({})))[id], own = (lift?.gear ?? []).filter((g) => g.kind === 'bell'); if (!own.length) continue; seen++;
    const weight = oneWeight((lb, kind) => { const from = drawn.length, b = makeBell(lb, paint, kind); b.userData.said = drawn.slice(from); return b; }, 'dial'); makeGear({ scene: { add() {} }, lifter: { work() {}, meshes: { skin: { material: {} } } }, bell: weight.bell }, { ...lift, gear: own });
    for (const [set, want] of [[undefined, own[0].lb ?? 25], [5, 5], [40, 40], [52.5, 52.5], [51, 50], [null, own[0].lb ?? 25]]) {
      weight.set({ lb: set }); assert.equal(weight.all.length, own.length, id);
      for (const b of weight.all) { const u = b.children[0].userData; assert.equal(b.children.length, 1, id); assert.equal(u.lb, want, `${id} at ${set}`); assert.deepEqual(u.said, [String(want)], `${id} at ${set}: the number`); assert.deepEqual(u.on, stackFor(want).on, `${id} at ${set}: the plates`); }
      assert.equal(weight.words(lift.gear), `${want} lb${own.length > 1 ? ' each hand' : own[0].hand ? ', one hand' : ''}`, `${id} at ${set}: the words`);
    }
  }
  assert.ok(seen > 15, `${seen} lifts`); assert.equal(oneWeight(() => new T.Group()).words([{ kind: 'bar' }]), ''); assert.equal(oneWeight(() => new T.Group()).words(undefined), '');
  const legs = oneWeight(() => new T.Group()), piece = [{ kind: 'legs', side: 10 }]; assert.equal(legs.words(piece), '10 lb each side'); legs.set({ lb: 36 }); assert.equal(legs.words(piece), '35 lb each side', 'only what the iron can make'); assert.equal(legs.side(10), 36);
});
test('a set with the light fixed pair shows that pair with its own number, not the adjustable one at its nearest setting', async (t) => {
  const drawn = [], pen = new Proxy({}, { get: (_, k) => (k === 'fillText' ? (w) => drawn.push(w) : () => {}), set: () => true }); globalThis.document = madeUp({ createElement: (): HTMLCanvasElement => madeUp({ getContext: () => pen }) }); t.after(() => { delete globalThis.document; });
  const [{ oneWeight }, { makeBell }, { fixedLine }, { DAYS }, T] = await Promise.all([import('../../src/lifter3d/weight.ts'), import('../../src/lifter3d/gear.ts'), import('../../src/strength/words.ts'), import('../../src/strength/program.ts'), import('../../src/lifter3d/vendor/three.js')]);
  const m = new T.MeshStandardMaterial(), paint = { plate: m, dark: m, bright: m }, weight = oneWeight((lb, kind) => makeBell(lb, paint, kind), 'dial'), b = weight.bell();
  weight.set({ lb: 8, bells: 'fixed' }); assert.equal(drawn.at(-1), '8'); assert.equal(b.children[0].userData.turning.length, 2, 'one a side, turned upright in the picture');
  const long = () => { let z = 0; b.traverse((o) => { const a = o.geometry?.attributes?.position; if (o.parent === b.children[0]) for (let i = 0; i < (a?.count ?? 0); i++) z = Math.max(z, Math.abs(a.getZ(i))); }); return z; }; const small = long(); weight.set({ lb: 20, bells: 'dial' }); assert.equal(drawn.at(-1), '20'); assert.ok(small < 0.7 * long(), `${small} against ${long()}`);
  const curl = DAYS.easy.items.find((x) => x.ex === 'curl'); assert.ok(fixedLine({ ...curl, load: 'each', weight: 8 })); assert.equal(fixedLine({ ...curl, load: 'each', weight: 20 }), '');
  const main = readFileSync(new URL('../../src/strength/main.ts', import.meta.url), 'utf8'); assert.match(main, /fixed: Boolean\(fixedLine\(step, store\.kit\)\)/);
});
/** Every lift's name, from the files. */
const ids = () => readdirSync(new URL('../../src/lifter3d/lifts/', import.meta.url)).filter((f) => !/^(family|index|kit|move|gear|where|skin|hands|README|green|strip|brace)/.test(f)).map((f) => f.slice(0, -3));
/** Lifts whose dumbbell stands on end or hangs so that no level view shows its number: there the words under the name carry it. */
const WORDS_ONLY = ['goblet-squat', 'triceps', 'kickback', 'row', 'calf-raise', 'rfe-split-squat', 'rfe-1half']; // from the row on: a set is watched from where the working muscle, or the foot on the bench, shows best, and there the handles lie across the picture
test('in the main view of every dumbbell lift the number on at least one weight can be read at some moment of the rep', async () => {
  const [{ loadLifts }, { perform }, { whereIs }, { readBody }, { camera }, { SPOTS, PLAIN }] = await Promise.all([import('../../src/lifter3d/lifts/index.ts'), import('../../src/lifter3d/lifts/move.ts'), import('../../src/lifter3d/lifts/where.ts'), import('../../tools/lifter3d/body.mts'), import('../../src/lifter3d/swing.ts'), import('../../src/lifter3d/spots.ts')]);
  const body = await readBody(), bad = [];
  for (const id of ids()) {
    const lift = (await loadLifts([id]).catch(() => ({})))[id], bells = (lift?.gear ?? []).filter((g) => g.kind === 'bell'); if (!bells.length) continue;
    const show = perform(lift, body), c = camera({ at: [0, 0.8, 0], tall: 2, ...(SPOTS[id] ?? PLAIN).main }), v = c.from.map((x, i) => x - c.to[i]);
    const best = Math.min(...[0, 0.5, 1].flatMap((k) => bells.map((g) => { const a = whereIs(g, show.by(k), k).axis; return (Math.acos(Math.abs(a.reduce((t, x, i) => t + x * v[i], 0)) / Math.hypot(...a) / Math.hypot(...v)) * 180) / Math.PI; })));
    if (best > 57 !== WORDS_ONLY.includes(id)) bad.push(`${id} ${best.toFixed(0)}`); // past 57 degrees the number is squeezed to less than about half its width
  }
  assert.deepEqual(bad, []);
});

test('goblet squat with the dialed dumbbell: both palms really lie under the top plate, fingers up round its front, and no hand, arm or trunk goes into metal, all the way down', async () => {
  const [{ dialCup }, { loadLifts }, { perform }, { whereIs }, { skinOf }, { readBody }, { dot, mul }] = await Promise.all(['src/lifter3d/dial-cup.ts', 'src/lifter3d/lifts/index.ts', 'src/lifter3d/lifts/move.ts', 'src/lifter3d/lifts/where.ts', 'src/lifter3d/lifts/skin.ts', 'tools/lifter3d/body.mts', 'src/lifter3d/maths.ts'].map((f) => import(`../../${f}`)));
  const body = await readBody(), plain = (await loadLifts(['goblet-squat']))['goblet-squat'], lift = dialCup(plain), show = perform(lift, body), g = lift.gear.find((x) => x.kind === 'bell'), other = (await loadLifts(['curl'])).curl; assert.equal(dialCup(other), other);
  const plates = (SLOTS as Slot[]).filter((_, i) => stackFor(25).on[i]), top = plates[0], metal = [[0.0168, -DIAL.half, DIAL.half], [0.052, DIAL.half - DIAL.knob, DIAL.half], ...plates.flatMap((p) => [[p.r, p.at, p.at + p.thick], [p.r, -p.at - p.thick, -p.at]])];
  const skins = { hand: [skinOf(body, /^(wrist|finger)/, { every: 2 }), 0.0055], arm: [skinOf(body, /^(lowerarm|upperarm)/, { every: 8 }), 0.004], trunk: [skinOf(body, /^(spine|neck|head|clavicle)/, { every: 6 }), 0.012] };
  for (const k of [0, 0.5, 1]) {
    const s = show.by(k), { at, axis } = whereIs(g, s, k), place = (p) => { const q = sub(p, at), z = dot(q, axis); return [z, len(sub(q, mul(axis, z)))]; };
    for (const [name, [skin, give]] of Object.entries(skins)) { const deep = Math.max(...skin.at(s).map((p) => { const [z, r] = place(p); return Math.max(...metal.map(([R, a, b]) => Math.min(R - r, z - a, b - z))); })); assert.ok(deep < give, `${name} ${(deep * 1000).toFixed(1)} mm into the metal at ${k}`); }
    for (const side of ['L', 'R']) {
      const hand = skinOf(body, new RegExp(`^(wrist|finger).*\\.${side}$`), { every: 2 }), pts = hand.at(s).map(place), under = pts.filter(([z, r], i) => !/-[23]/.test(hand.bone(i)) && r < top.r && z < top.at + 0.002 && z > top.at - 0.012).length, round = pts.filter(([z, r]) => r > top.r && r < top.r + 0.012 && z > top.at).length;
      assert.ok(under > 25, `${side}: ${under} points of the palm carry the plate at ${k}`); assert.ok(round > 15, `${side}: ${round} points of the fingers lie round its edge at ${k}`);
    }
  }
});

test('every slot of the bench has its angle etched by it, four on the seat and seven on the back, on both sides, and one can light up', async (t) => {
  const pages = []; globalThis.document = madeUp({ createElement: (): HTMLCanvasElement => { const page: Partial<CanvasRenderingContext2D> & { words: [string, number][] } = { words: [] }; pages.push(page); return madeUp({ getContext: () => new Proxy(page, { get: (o, k) => (k === 'fillText' ? (w, x) => o.words.push([w, x]) : k === 'clearRect' ? () => { o.words = []; } : typeof k === 'string' && k in o ? o[k] : () => {}), set: () => true }) }); } }); t.after(() => { delete globalThis.document; });
  const { makeBench } = await import('../../src/lifter3d/bench-frame.ts'), T = await import('../../src/lifter3d/vendor/three.js'), m = new T.MeshStandardMaterial(), bench = makeBench({ pad: m, board: m, steel: m, dark: m, bright: m });
  const said = (p) => [...new Set(p.words.map(([w]) => w.replace('\u2212', '-')))].map(Number).sort((a, b) => a - b), full = pages.filter((p) => p.words.length);
  assert.deepEqual(full.map(said), [BACK_NOTCHES, BACK_NOTCHES, SEAT_NOTCHES, SEAT_NOTCHES]); assert.deepEqual(SEAT_NOTCHES, [-15, 0, 10, 20]); assert.deepEqual(BACK_NOTCHES, [0, 15, 30, 45, 60, 75, 85]);
  const glow = () => pages.filter((p) => !full.includes(p) && p.words.length).map((p) => said(p).join()); assert.deepEqual(glow(), []); bench.userData.light('seat', 10); assert.deepEqual(glow(), ['10', '10']); bench.userData.light('seat', 20); assert.deepEqual(glow(), ['20', '20']); bench.userData.light('seat', null); bench.userData.light('back', 30, 0.5); assert.deepEqual(glow(), ['30', '30', '20', '20']);
  const seen = []; bench.traverse((o) => { if (o.material?.map && o.visible && o.material.opacity === 0.5) seen.push(o); }); assert.equal(seen.length, 2, 'the back number glows on both sides, the seat number is out');
});

test('leg lifts on the attachment: the bench is one slope, his knees stay on the lever\'s axle, the rollers stay in reach, and the roller he pushes lies on his shins or calves all the way', async () => {
  const [{ onLegPiece }, { LEG, LEG_BENCH, ROOM, legAt, platesFor }, { loadLifts }, { perform }, { whereIs }, { skinOf }, { readBody }] = await Promise.all(['src/lifter3d/leg-lifts.ts', 'src/lifter3d/leg-piece.ts', 'src/lifter3d/lifts/index.ts', 'src/lifter3d/lifts/move.ts', 'src/lifter3d/lifts/where.ts', 'src/lifter3d/lifts/skin.ts', 'tools/lifter3d/body.mts'].map((f) => import(`../../${f}`)));
  assert.ok(BACK_NOTCHES.includes(LEG_BENCH.incline) && SEAT_NOTCHES.includes(LEG_BENCH.seat) && LEG_BENCH.seat === -LEG_BENCH.incline);
  for (const far of ROOM.ext) { const y = legAt(0, { ext: far }).ext[1]; assert.ok(y > 0.31 && y < 0.48, `extension roller ${y}`); } for (const far of ROOM.curl) { const y = legAt(0, { curl: far }).curl[1]; assert.ok(y > 0.85 && y < 0.915, `curl roller ${y}`); }
  assert.deepEqual(platesFor(35), { on: [[25, 0.14, 0.036], [10, 0.114, 0.026]], left: 0 }); assert.equal(platesFor(4).left, 1.5);
  const body = await readBody(), skin = skinOf(body, /^lowerleg/, { every: 2 }), low = skinOf(body, /^foot/, { every: 4 }), curl = (await loadLifts(['curl'])).curl; assert.equal(onLegPiece(curl), curl);
  for (const [id, which] of [['leg-extension', 'ext'], ['leg-curl', 'curl']]) {
    const lift = onLegPiece((await loadLifts([id]))[id]), show = perform(lift, body), g = lift.gear.find((x) => x.kind === 'legs'), swings = [];
    for (const k of [0, 0.25, 0.5, 0.75, 1]) {
      const s = show.by(k), w = whereIs(g, s, k), [x, y] = legAt(w.swing, w)[which]; swings.push(w.swing);
      for (const d of ['L', 'R']) { const j = s.joints[d].knee; assert.ok(Math.hypot(j[0] - LEG.pivot[0], j[1] - LEG.pivot[1]) < 0.03, `${id}: knee off the axle at ${k}`); }
      const near = Math.min(...skin.at(s).map((p) => Math.hypot(p[0] - x, p[1] - y))) - LEG.roller.r; assert.ok(Math.abs(near) < 0.014, `${id}: roller ${(near * 1000).toFixed(0)} mm off the leg at ${k}`);
      assert.ok(Math.min(...low.at(s).map((p) => p[1])) > 0.05, `${id}: shoes clear of the floor at ${k}`);
    }
    assert.ok(swings.every((v, i) => !i || v > swings[i - 1]) && swings.at(-1) - swings[0] > 80, `${id} swings ${swings.map(Math.round)}`);
  }
});

/** Q: "Why are his toes bent up for no reason?" The shoes are his and every lift shares them: a lift on the balls of his feet bent them, the next one had no word on shoes, and they stayed bent for a whole workout. */
test('a lift that bends his shoes never leaves them bent for the next one, and one that is built meanwhile takes no bent shoe for a flat one', async () => {
  const T = await import('../../src/lifter3d/vendor/three.js'), { liftFor } = await import('../../src/lifter3d/lift.ts'), { bends } = await import('../../src/lifter3d/shoe-bend.ts'), { readBody } = await import('../../tools/lifter3d/body.mts'), body = await readBody();
  const shoe = () => { const g = new T.Group(); g.add(new T.Mesh(new T.BoxGeometry(0.1, 0.06, 0.3, 1, 1, 12).translate(0, 0.03, 0.08))); return g; }, group = new T.Group(), shoes = [shoe(), shoe()]; group.add(...shoes);
  const points = () => shoes.map((s) => [...s.children[0].geometry.attributes.position.array].map((v) => v.toFixed(4)).join()), flat = points();
  const stage = { scene: new T.Scene(), set() {}, bell: () => new T.Group(), words: () => '', lifter: { group, meshes: { skin: {} }, work() {}, tense() {} } };
  const up = await liftFor('cs-row', body, stage); up.solved(0); assert.ok(Math.min(...bends(stage)) > 10, 'on the balls of his feet'); assert.notDeepEqual(points(), flat);
  for (const id of ['hammer-curl', 'row', 'lateral-raise', 'db-bench']) { up.use(true); up.solved(0); const l = await liftFor(id, body, stage); up.use(false); l.use(true); l.solved(0); assert.deepEqual(bends(stage), [0, 0], id); assert.deepEqual(points(), flat, id); }
  up.use(true); up.solved(0); const second = await liftFor('push-up', body, stage); up.use(false); second.use(true); second.use(false); (await liftFor('curl', body, stage)).use(true); assert.deepEqual(points(), flat, 'built on bent shoes');
});
test('in every lift a shoe on the floor lies flat, or he is up on the ball of it and the shoe bends there: never a sole at a slant', async () => {
  const [{ loadLifts }, { perform }, { whereIs }, { readBody }, { turn, add }] = await Promise.all([import('../../src/lifter3d/lifts/index.ts'), import('../../src/lifter3d/lifts/move.ts'), import('../../src/lifter3d/lifts/where.ts'), import('../../tools/lifter3d/body.mts'), import('../../src/lifter3d/maths.ts')]), body = await readBody(), bad = [];
  for (const [id, lift] of Object.entries(await loadLifts())) { if (!lift) continue; const show = perform(lift, body), toes = (lift.gear ?? []).find((g) => g.kind === 'toes');
    for (const k of [0, 0.5, 1]) { const v = show.by(k); for (const s of ['L', 'R']) { const q = v.feet?.[s]; if (!q) continue; const at = (z) => add(v.joints[s].ankle, turn(q, [0, -0.0715, z]))[1], heel = at(-0.06), ball = at(0.135), tip = at(0.2); if (Math.min(ball, tip) > 0.03) continue; // clear of the floor, or on his heels with his legs out
      const slant = (Math.asin((heel - ball) / 0.195) * 180) / Math.PI, bent = toes ? whereIs(toes, v, k).lift(s, toes.height ?? 0) : 0; if (Math.abs(slant - bent) > 7 && !(toes?.height)) bad.push(`${id} ${s} at ${k}: the sole slants ${slant.toFixed(0)}, the shoe bends ${bent.toFixed(0)}`); } } }
  assert.deepEqual(bad, []);
});
test('on the way down after a close grip press the weights stay in his hands', async () => {
  const T = await import('../../src/lifter3d/vendor/three.js'), { liftFor } = await import('../../src/lifter3d/lift.ts'), { lieBack } = await import('../../src/lifter3d/way-in/lie-back.ts'), { LIFTS } = await import('../../src/lifter3d/lifts/index.ts'), { readBody } = await import('../../tools/lifter3d/body.mts'), body = await readBody(), bells = [];
  const stage = { scene: new T.Scene(), set() {}, bell: () => { const g = new T.Group(); bells.push(g); return g; }, words: () => '', lifter: { group: new T.Group(), meshes: { skin: {} }, work() {}, tense() {} } };
  const l = await liftFor('close-press', body, stage), way = lieBack(body, LIFTS['close-press']); for (const sec of [0, 1.5, 3, 6]) { const { solved } = way.down(sec); l.carry(solved); for (const [i, s] of ['L', 'R'].entries()) assert.ok(bells[i].position.distanceTo(new T.Vector3(...solved.grip[s].at)) < 0.03, `${s} at ${sec}`); }
});
