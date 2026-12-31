/**
 * The 3D lifter in the running workout. One stage holds every lift of the day, drawn by the same code as the scenes on the TV (lift.js,
 * stage.js, spots.js), so what was looked at there is what runs here. The workout says where the rep is; this only shows it.
 * It knows nothing of sets, voices or saving, and never will: he teaches form, he is not the person lifting (lifter.js, top). It may throw: whoever calls it (../strength/in3d.js) then goes back to the flat figure.
 *
 *   const live = await makeLive(canvas, ids, { marks, font })     these lifts built, drawn once and ready
 *   await live.add(id)                                            one more, while he stands there: the picture on screen stays as it is
 *   live.draw({ ex, lb, sec, tempo } | { ex, lb, k, back }, { width, height, room, by, mirrored })
 *     sec: seconds into the rep at the app's own tempo { down, up, hold }; or k: how far the rep is, 0..1, and back: true on the way home
 *     room: what to leave free beside him, shares of the picture [left, right, bottom, top]; by: ms since the last picture
 *       and, for a lift that only his arms do, the height in the room under which he may be cut off, metres
 *     loop: true: a rep out of a loop (../lift-loop.js): every rep is drawn like the first, and at() says what stands beside him and where
 *     draws: true: what a commentator would draw beside him (drawn.js) is drawn, in light; false or left out, or while the lesson points at something: it is wiped
 *   live.turn(name), live.drag([right, down]), live.zoom(by): the camera round the lift that is on (around.js); it stays there for that lift until turn('home')
 *     round: a moment of the lift's slow rounds (rounds.js at()), in place of look: { cam: [from, to], go, step, share, blades }; on: seconds into his way onto the bench instead
 *     move: { t, taught }: seconds into a gentle move of a rest (moves/index.js), in place of sec and k: ex is the move then
 *     look: a moment of the lift's lesson (tour.js at()), with k: the camera on its way round, and what is drawn on him there, on the canvas `marks`
 */
import { theBody, turn } from './body.js';
import { paintings } from './painting.js';
import { makeStage, fit } from './stage.js';
import { liftFor } from './lift.js';
import { camera, seatOf, between } from './swing.js';
import { SPOTS, PLAIN, OPENS, facingOf } from './spots.js';
import { TOURS, tourOf } from './tour.js';
import { SET_SPOTS } from './set-spots.js';
import { lieBack } from './way-in/lie-back.js';
import { LIFTS } from './lifts/index.js'; // empty until a lift is asked for
import { ELBOWS } from './drift.js';
import { lying, PRESS } from './poses.js';
import { partsOf, LOOSE, SET, roundsOf, seatOfStep } from './rounds.js';
import { along, drawCross, drawSaid, drawStop, TURNS } from './tour-marks.js';
import { clamp, mix, smooth } from './maths.js';
import { makeAround, closeTo, placeOf, lensAt, LENS, short } from './around.js';
import { makeHand } from './drawn.js';
import { LIGHTS, makeLight } from './light-line.js';
import { waitOn, coming, filmed } from './who.js';
import { MOVES, moveAt } from './moves/index.js';

export { FILMED, filmed, MAN_MS } from './who.js';
/** ms the picture takes to go out before another lift comes, and to come back: never a cut, never two men at once. */
export const FADE = { out: 220, back: 320 };
/** The lifts he is shown getting into before the first set, each from the pose this workout draws it in; and where the camera stands for it. */
const WAY_IN = { 'db-bench': { make: (body) => lieBack(body, { id: 'db-bench', pose: (k) => lying(k, { ...PRESS, open: ELBOWS['db-bench'].good }) }), view: { round: 28, up: 12 }, taught: true }, 'close-press': { make: (body) => lieBack(body, LIFTS['close-press']), view: { round: 28, up: 12 } } };
/** Is it another moment altogether, and not the next one: from the middle of his way onto the bench to lying there, or back? Then he goes and comes, as between two lifts. */
export const cuts = (was, want) => { if (!was) return false; if ((was.down == null) !== (want.down == null)) return want.down == null || want.down > 0.5; const [a, b] = [was.round, want.round].map((r) => r?.on ?? null); return a === null ? b !== null : b === null ? !was.round.landed : Math.abs(a - b) > 1; };
/** ms the camera takes from the side a lift is learned from (spots.js OPENS) to the set's own view, and back: slower than a word's, since nobody asked. */
export const ROUND_MS = 1700;

/** How long a picture takes, ms. Too slow, and plainer() can make him plainer (it answers whether it did): then that is tried instead. */
export async function tryBoth(once, most = Infinity, plainer = () => false) { const ms = await once(); return ms > most && plainer() ? once() : ms; }

/** Seconds of one rep in four parts, in the order they come: away from the start, the stop there, back, the stop at home. */
export const parts = (starts, { down, up, turn, top }) => (starts === 'bottom' ? [up, top, down, turn] : [down, turn, up, top]);
/**
 * The scene's own second for a second of the app's rep. Each part is stretched to the app's time, so the ends of the rep are where the
 * voice says they are, and in between he moves like someone with a real weight, as the scene has it.
 */
export function warp(sec, app, own) {
  const whole = app.reduce((a, b) => a + b, 0); let s = ((sec % whole) + whole) % whole, at = 0;
  for (let i = 0; i < 4; i++) { if (s < app[i] || i === 3) return at + (app[i] ? s / app[i] : 0) * own[i]; s -= app[i]; at += own[i]; }
  return 0;
}
/** The scene's own second where the rep is k of the way, on the way out or back. clock(sec): how far the rep is. */
export function secondAt(k, back, clock, own) {
  let [a, b] = back ? [own[0] + own[1], own[0] + own[1] + own[2]] : [0, own[0]]; const want = clamp(k);
  if (!back && want >= 1) return own[0]; if (back && want <= 0) return b;
  for (let n = 0; n < 24; n++) { const m = (a + b) / 2; if (clock(m) < want === !back) a = m; else b = m; }
  return (a + b) / 2;
}

/** Points along his arms, legs, trunk and head, and the weights in his hands. */
const limbsOf = ({ joints: j, grip }) => [[j.crown, j.neck], ...[[0.13, 0], [0, 0.13]].map(([x, y]) => [j.head.map((v, i) => v - [x, y, 0][i]), j.head.map((v, i) => v + [x, y, 0][i])]), [j.neck, j.hips], ...['L', 'R'].flatMap((d) => { const { shoulder, elbow, wrist, hip, knee, ankle } = j[d], g = grip[d]; return [[shoulder, elbow], [elbow, wrist], [shoulder, hip], [hip, knee], [knee, ankle], [ankle, [ankle[0] - 0.18, ankle[1] - 0.06, ankle[2]]], [g.at.map((v, i) => v - 0.18 * g.axis[i]), g.at.map((v, i) => v + 0.18 * g.axis[i])]]; })].flatMap(([a, b]) => along(a, b));
const NOTHING = { strokes: [], say: null };
/** The points that have to be in the picture where he may be cut off at a height. */
const inPicture = (all, from = 0) => (from ? all.filter((p) => p[1] >= from) : all);
/** The points no farther along the floor than an arm's reach past him. */
const near = (all, s) => { const x = [s.joints.crown, s.joints.L.ankle, s.joints.L.knee, s.joints.hips].map((p) => p[0]), [lo, hi] = [Math.min(...x) - 0.1, Math.max(...x) + 0.1]; return all.filter((p) => p[0] >= lo && p[0] <= hi); };
/**
 * Where he stands well off the middle of his picture (a rest has words on one side only), the camera still looks straight at him, and the picture is the part of a
 * wider one that the page shows. Without it he is seen from the side at the edge of a wide lens: one arm long, the other over his face.
 * @param {number} w @param {number[]} room what is left free, shares [left, right, ..] @returns {{full: number, from: number, room: number[]}|null}
 */
export function lensOf(w, room) {
  const [l, r] = room; if (Math.abs(l - r) < 0.08) return null;
  const middle = (l + 1 - r) / 2, half = Math.max(middle, 1 - middle), free = (1 - (1 - l - r) / (2 * half)) / 2;
  return { full: 2 * half * w, from: (half - middle) * w, room: [free, free, ...room.slice(2)] };
}
/**
 * What has to be in the picture of a stop seen from near: where words stand over his place, his head too, or he would stand behind them.
 * @param {number[][]} near the points it shows @param {number[]} top his crown @param {number[]} room what is left free, shares [left, right, under, over]
 */
export const underWords = (near, top, room) => (room[3] > 0.15 && top[1] > Math.max(...near.map((p) => p[1])) + 0.1 ? [...near, [top[0], top[1] + 0.08, top[2]]] : near);
/**
 * How long a picture takes when they follow each other, ms: draw them all, then wait for the graphics card once. Waiting after every single one
 * costs a phone several times the picture itself (it draws in tiles, and rests between), and would turn away a phone that keeps up with ease.
 * @param {(i: number) => void} draw @param {() => void} wait until all that was asked for is there @param {number} pictures @param {() => number} [clock]
 */
export function each(draw, wait, pictures, clock = () => performance.now()) {
  wait(); const from = clock(); for (let i = 0; i < pictures; i++) draw(i); wait(); return (clock() - from) / pictures;
}
/** One picture in this many ms on a phone: 30 a second, as a film. A lift is slow enough for it, and the phone does half the work and stays cooler. */
export const CALM_MS = 1000 / 30;
/**
 * Which pictures to draw, so that they come evenly whatever beat the page has (60, 90 or, on a busy phone, 47 a second): the page's turn nearest to when one is due.
 * due(ms since it was asked) answers the ms since the last one drawn, or 0: not yet. next(): the next one in any case, for a finger that turns him or a new lift.
 */
export function calmly(beat = CALM_MS) {
  let owed = 0, late = 0, now = true;
  return { due(by) { owed += by; if (!now && owed < beat - late - by / 2) return 0; late = now ? 0 : Math.max(-beat, Math.min(beat, late + owed - beat)) * 0.9; // a little forgotten each time, or a page that is a hair off 60 slips now and then
    const ms = owed; owed = 0; now = false; return ms; }, next() { now = true; } };
}

/**
 * May what is drawn beside him be there now? Not while a stop has its own line, and only where it is read from (read).
 * In the rounds of a rest it belongs to the plain slow rep (round.sec), from the set's own view too, for there it runs with him: while he waited the line hung beside his other arm, and while the camera swung past his front it flashed up.
 */
export const mayDraw = ({ draws, stop = null, round = null, turned = false, read = true }) => Boolean(draws) && !stop && (round ? round.sec != null && (read || !turned) : read);

export async function makeLive(canvas, ids, { quality = 'laptop', marks = null, font = 'system-ui, sans-serif', outfit = 'plain', man = filmed(), wait = null } = {}) {
  const his = coming(man, quality), [body, pictures] = await Promise.all([theBody(), paintings()]), files = await his(wait ?? waitOn(quality)), stage = makeStage(canvas, body, { width: 640, height: 360, quality, pictures, outfit }), lifts = {};
  const around = makeAround(), beam = makeLight(stage.scene);
  let filmMan = Boolean(files && stage.be(files)), calm = quality === 'phone'; const beat = calmly();
  stage.set({ bells: 'dial' }); await turn();
  const build = async (id) => { const lift = await liftFor(id, body, stage, 'dial', { even: true }); lift.use(false); return { ...lift, own: parts(lift.starts, lift.beat), seats: new Map() }; };
  for (const id of ids) { lifts[id] = await build(id); await turn(); }
  /** His way into a lift, made the first time it is asked for. */
  const wayOf = (id) => (WAY_IN[id] && lifts[id] ? (lifts[id].way ??= WAY_IN[id].make(body)) : null);
  let on = null, weight, small = false, size = '', fade = 1, was = null, last = null, frame = null, turnedRound = false;
  /** A stop seen from near leaves part of him out. Where words stand over his place (room: left, right, under, over) that part may never be the upper one: he would stand behind them. */
  const wholeUnder = (l, stop, room) => underWords(pointsAt(l, stop), goodAt(l, stop).joints.crown, room);
  /** The camera for a place, just near enough that all of him fits: 'set' the set's own view, 'home' where the lesson begins, or a stop of the lesson. */
  const seat = (id, place, { width: w, height: h, room }) => {
    const l = lifts[id], key = [place, w, h, ...room].join(); if (l.seats.has(key)) return l.seats.get(key);
    if (place === 'open') { l.seats.set(key, frameOf(openOf(id), inPicture(keptOf(id, l), room[4]), { width: w, height: h, room })); return l.seats.get(key); }
    if (place === 'on') { const way = wayOf(id); l.seats.set(key, frameOf(WAY_IN[id].view, way.steps.flatMap((s) => [s.from, (s.from + s.to) / 2]).flatMap((t) => l.outline(way.at(t).solved, 0)), { width: w, height: h, room })); return l.seats.get(key); }
    const tour = TOURS[id], step = place[0] === 'r' ? partsOf(id)[+place[1]] : null, stop = step ?? tour?.stops[place], view = stop?.view ?? (place === 'home' ? tour?.home : null) ?? (SPOTS[id] ?? PLAIN).main;
    l.seats.set(key, frameOf(view, step ? (step.near ? pointsOf(l, step, id) : inPicture(pointsOf(l, step, id), room[4])) : stop ? wholeUnder(l, stop, room) : inPicture(l.keep(), room[4]), { width: w, height: h, room })); return l.seats.get(key);
  };
  /** All that has to be in the picture: him, his weight, and what is drawn beside him. */
  const keptOf = (id, l, front = false) => ((l.kept ??= {})[front] ??= [...l.keep(), ...(hand(l, id)?.keep(front) ?? [])]);
  /** Is he seen from the front, from there? */
  const isFront = (l, round) => Math.abs(short(round, frontOf(l))) < 40;
  /** And is he seen from where what is drawn beside him is read: near his side or his front? From between them the row's light hung beside his other arm. */
  const isRead = (id, l, round) => isFront(l, round) || Math.abs(short(round, (l.side ??= placeOf('side', mainOf(id), frontOf(l)).round))) < 25;
  /** The camera in a direction, just near enough that these points fill his place. */
  const frameOf = (view, points, { width: w, height: h, room }) => { const lens = lensOf(w, room); return seatOf(fit(camera({ at: [0, 0.8, 0], tall: 2, ...view }), points, (lens?.full ?? w) / h, lens?.room ?? room)); };
  /** Where they have turned him to (around.js): all of him, or nearer to what the lift is about. Worked out again only when it moves. */
  const ownSeat = (id, l, { round, up, near }, at, keep = l) => {
    const key = [round.toFixed(1), up.toFixed(1), near.toFixed(3), at.width, at.height, ...at.room].join(); if (keep.own_?.key === key) return keep.own_.seat;
    l.parts ??= closeTo(id, [0, 0.5, 1].map((k) => held(l, k, null)), l.one); const m = mainOf(id), lens = lensAt(round, up, frontOf(l), Boolean(LIGHTS[id]?.front)), view = { round, up, fov: m.fov ? mix(m.fov, lens, smooth(0, 30, Math.hypot(short(round, m.round), up - m.up))) : lens }, from = (front) => frameOf(view, inPicture(keptOf(id, l, front), at.room[4]), at);
    const toFront = LIGHTS[id]?.front ? 1 - smooth(15, 75, Math.abs(short(round, frontOf(l)))) : 0, all = toFront <= 0 ? from(false) : toFront >= 1 ? from(true) : between(from(false), from(true), toFront); // what is drawn from the front needs other room: on the way round it comes bit by bit, or the picture jumped (loops.mjs, the row)
    let seat_ = all; if (near > 0) { seat_ = between(all, frameOf(view, l.parts, at), Math.min(near, 1)); seat_.tall *= 0.72 ** Math.max(0, near - 1); }
    keep.own_ = { key, seat: seat_ }; return seat_;
  };
  /** What the lift itself shows, where a camera in front of him stands, and the side it is learned from. learns: how far the camera is over there, 0..1. */
  const mainOf = (id) => (SPOTS[id] ?? PLAIN).main, frontOf = (l) => (l.front ??= facingOf(l.solved(0)).front), openOf = (id) => (OPENS[id] ? { ...placeOf(OPENS[id], mainOf(id), frontOf(lifts[id])), near: 0, fov: LENS.side } : null);
  let learns = 0;
  const homeOf = (id) => (learns > 0.5 ? openOf(id) : mainOf(id));
  /** The lift's second at an end of its rep. */
  const endOf = (l, k) => (k ? l.own[0] : 0);
  /** Him doing it right where a stop has him: the lines are worked out from this one, so they stay where they belong when he drifts. */
  const goodAt = (l, stop) => { l.good ??= new Map(); if (!l.good.has(stop)) l.good.set(stop, l.solved(endOf(l, stop.at))); return l.good.get(stop); };
  /** And him all the way in the mistake. */
  const badAt = (l, stop) => { l.bad ??= new Map(); if (!l.bad.has(stop)) l.bad.set(stop, l.solved(endOf(l, stop.at), 1)); return l.bad.get(stop); };
  /** What must be in the picture of a stop: him right and him wrong, and the line itself. */
  const pointsAt = (l, stop) => {
    const sec = endOf(l, stop.at), good = goodAt(l, stop), all = l.outline(good, sec); if (stop.wrong) { const bad = badAt(l, stop); all.push(...l.outline(bad, sec), ...stop.cross(bad).flatMap((p) => [p, [p[0], p[1] + 0.12, p[2]]])); }
    return [...(stop.near ? stop.near(good, all) : [...all, ...l.keep()]), ...(stop.mark(good, good, l.gear(good, sec)).holds ?? []).flat()];
  };
  /** Him at a place in the rep, his blades loose or set, worked out once. */
  const held = (l, k, b) => { l.poses ??= new Map(); const key = `${k}|${b}`; if (!l.poses.has(key)) l.poses.set(key, l.solved(secondAt(k, false, l.clock, l.own), 0, bladesOf(l, b))); return l.poses.get(key); };
  const bladesOf = (l, b) => (l.sets && b != null ? { back: mix(LOOSE.back, SET.back, b), up: mix(LOOSE.up, SET.up, b) } : undefined);
  /** What must be in the picture of a step of the rounds: him wherever he goes while the camera has that place. */
  const pointsOf = (l, step, id) => [0, 0.5, 1].flatMap((k) => { const s = held(l, k, 1), all = [...l.outline(s, secondAt(k, false, l.clock, l.own)), ...(partsOf(id).some((x) => x.near) && !step.near ? l.keep() : [])]; return step.near ? step.near(s, all) : all; });
  /** Everything the rounds of a lift need, worked out before they begin: nothing may stand still once he moves. */
  const readyFor = (id, l, at) => { const key = [at.width, at.height, ...at.room].join(); if (l.ready === key) return; l.ready = key; l.sets = partsOf(id).some((s) => s.blades); for (const p of ['set', ...partsOf(id).map((_, n) => `r${seatOfStep(id, n)}`)]) seat(id, p, at); held(l, 0, 0); l.path ??= Array.from({ length: 13 }, (_, i) => held(l, i / 12, 1)); };
  const turnTo = (ex, lb, fixed) => {
    if (on !== ex) { if (on) lifts[on].use(false); lifts[ex].use(true); }
    if (weight !== lb || small !== fixed) stage.set({ lb, bells: fixed ? 'fixed' : 'dial' }); // null: a lift with no weight, or one that keeps its own
    on = ex; weight = lb; small = fixed;
  };
  /** What the word stands clear of, and what it stands by: him at the end he drifts to, not on his way, so a word never moves while it is read. The far end of a bench doesn't count. */
  const beside = (l, stop, sec, s) => ({ body: [...near(l.outline(s, sec), s), ...[-0.2, 0.2].map((x) => [s.joints.hips[0] + x, s.joints.hips[1], 0])], by: stop.cross?.(s) ?? [], limbs: limbsOf(s) });
  /** A gentle move of a rest: all of him, and close by the muscle it pulls, which lights up there. */
  const showMove = ({ ex, move }, { width, height, room }) => {
    const l = lifts[ex], m = MOVES[ex], at = { width, height, room }, now = moveAt(ex, move.t, move), key = ['move', width, height, ...room].join(), end = secondAt(1, false, l.clock, l.own);
    if (!l.seats.has(key)) l.seats.set(key, [frameOf(m.view, [...l.keep(), ...l.outline(l.solved(end, 1), end)], at), m.close && frameOf(m.close, m.near(l.solved(end).joints, width > height * 1.2), at)]);
    const [far, close] = l.seats.get(key), cam = camera(close ? between(far, close, now.near) : far), solved = l.solved(secondAt(now.k, false, l.clock, l.own), now.drift);
    stage.mark({}); beam.draw([], cam.from); stage.lifter.glow(m.glow ?? null, now.lit, m.side); stage.draw(solved, cam, { load: 0, breath: now.breath, held: l.held, lens: lensOf(width, room) }); stage.lifter.glow(null);
    last = { ex, sec: 0, lb: weight, fixed: small, breath: now.breath, solved, turned: false, move: now }; draws(width, height, now.drift > 0.02 ? (x) => { const [a, b] = stage.project(m.cross(solved.joints)); drawCross(x, [a * width, b * height], Math.min(height / 40, 14), now.drift); } : null);
  };
  const show = (want, { width, height, room, by = 0 }) => {
    if (want.move && MOVES[on]) return showMove(want, { width, height, room });
    const l = lifts[on], ownSec = (s) => warp(s, parts(l.starts, { ...want.tempo, turn: want.tempo.hold, top: want.tempo.hold }), l.own), sec = want.sec != null ? ownSec(want.sec) : secondAt(want.k, want.back, l.clock, l.own);
    const r = want.round ?? null, at = { width, height, room: r ? [...room.slice(0, 3), Math.max(room[3], 0.09), ...room.slice(4)] : room }, m = want.look, // arms straight up: clear of where the picture fades out
       stop = m && m.stop != null ? TOURS[on].stops[m.stop] : null, good = stop && goodAt(l, stop), bad = stop?.wrong && badAt(l, stop), spot = (p) => (Array.isArray(p) ? between(spot(p[0]), spot(p[1]), p[2]) : seat(on, p === 'set' || p === 'on' ? p : `r${p}`, at)); if (r) readyFor(on, l, at);
    const over = OPENS[on] && want.draws && !m && !r ? 1 : 0; learns = by > 0 && last?.ex === on ? clamp(learns + (over ? 1 : -1) * (by / ROUND_MS)) : over;
    const off = want.down != null ? wayOf(on) : null, usual = off ? between(seat(on, 'set', at), seat(on, 'on', at), smooth(0, 1.4, want.down)) : m ? between(seat(on, m.from, at), seat(on, m.to, at), m.go) : r ? between(spot(r.cam[0]), spot(r.cam[1]), r.go) : seat(on, 'set', at), by_itself = learns > 0 ? between(usual, seat(on, 'open', at), smooth(0, 1, learns)) : usual, asked = around.at(on, by);
    const cam = camera(asked ? between(by_itself, ownSeat(on, l, asked, at), asked.go) : by_itself);
    const pen = hand(l, on); // before he is solved: working out where the marks go solves other moments
    const going = off ? off.down(want.down) : r?.on != null ? wayOf(on).at(r.on) : null, solved = going ? { ...going.solved, bells: going.bells } : l.solved(sec, m?.drift ?? r?.drift ?? 0, r ? bladesOf(l, r.blades) : undefined); // last: working out a place solves other moments, and the weights go where the newest one has them
    if (going) l.carry?.(solved);
    stage.mark({}); // what goes wrong is said by the line, the cross and the words: no color lands on his body (Eric, Dec 26)
    const drawn = pen?.at({ k: l.clock(sec), back: goingBack(l, sec), by, on: mayDraw({ draws: want.draws && !off, stop, round: r, turned: Boolean(asked), read: isRead(on, l, seatOf(cam).round) }), front: isFront(l, seatOf(cam).round), always: Boolean(want.loop), ...(want.sec != null && { soon: (dt) => l.clock(ownSec(want.soon ? want.soon(dt) : want.sec + dt)), takes: want.tempo[goingBack(l, sec) === (l.starts === 'bottom') ? 'down' : 'up'] }) }) ?? NOTHING; beam.draw(drawn.strokes, cam.from);
    stage.draw(solved, cam, { load: off ? 0 : l.load(sec), breath: off ? 0.5 : l.breath(sec), held: l.held, lens: lensOf(width, room) }); last = { ex: on, near: asked ? asked.near * asked.go : 0, sec, lb: weight, fixed: small, breath: l.breath(sec), solved, turned: Boolean(asked) || learns > 0, ...(m && { look: m }), ...(r && { round: r }), ...(want.loop && { said: drawn.say && { text: drawn.say.text, show: drawn.say.show, at: stage.project(drawn.say.at) } }) };
    const amiss = r && want.lone && r.drift > 0.02 ? partsOf(on)[r.step] : null; // with no light on the page to say where (a phone), a cross does
    draws(width, height, amiss ? (x) => { const [a, b] = stage.project(amiss.spot(solved)); drawCross(x, [a * width, b * height], Math.min(height / 40, 14), r.drift); } : drawn.say?.show > 0.01 ? (x) => drawSaid(x, width, height, stage.project, { ...drawn.say, font, mirrored: turnedRound }) : stop && ((x) => drawStop(x, width, height, stage.project, { mark: stop.mark(stop.moves ? solved : good, solved, l.gear(good, sec)), show: m.show, drift: m.drift, ok: stop.ok, wrong: stop.wrong, cross: stop.cross?.(solved) ?? [], ...beside(l, stop, sec, bad && m.drift > TURNS ? bad : good), font, sides: room.slice(0, 2).map((r) => r * width) })));
  };
  /** What is drawn beside him on this lift (drawn.js), or null. */
  const handOf = (l, id) => makeHand(id, { at: (name, k) => placed(l, name, k) }), hand = (l, id) => (l.hand === undefined ? (l.hand = handOf(l, id)) : l.hand);
  /**
   * The lift that is on once more, small and beside the big picture (../strength/peek.js): its own moment, camera and light, on the same lifter. Drawn on a corner of the canvas and
   * copied out before the big picture goes over it, so there is one lifter and one graphics card's worth of him. want: { ex, k, back }; into: the small canvas; width, height: on the glass, px.
   * @returns {{say: string|null}|null} the words of what is drawn beside him, or null: he is not there to be shown
   */
  const besideHim = { around: makeAround(), hands: new Map(), seats: {} };
  const peek = (want, { into, width: w, height: h, by = 0 }) => {
    const l = lifts[want.ex], dots = stage.renderer.getPixelRatio(); if (!l || on !== want.ex || fade < 1 || !frame || w > frame.width || h > frame.height) return null;
    const at = { width: w, height: h, room: [0.04, 0.04, 0.05, 0.05] }, home = seat(on, OPENS[on] ? 'open' : 'set', at), asked = besideHim.around.at(on, by), cam = camera(asked ? between(home, ownSeat(on, l, asked, at, besideHim.seats), asked.go) : home);
    if (!besideHim.hands.has(on)) besideHim.hands.set(on, handOf(l, on)); const pen = besideHim.hands.get(on), sec = secondAt(want.k, want.back, l.clock, l.own), solved = l.solved(sec); // last, as in show()
    const drawn = pen?.at({ k: l.clock(sec), back: want.back, by, on: isRead(on, l, seatOf(cam).round), front: isFront(l, seatOf(cam).round) }) ?? NOTHING; stage.mark({}); beam.draw(drawn.strokes, cam.from);
    stage.draw(solved, cam, { load: l.load(sec), breath: l.breath(sec), held: l.held, view: [0, 0, w, h] });
    beat.next(); // it was drawn on a corner of his own picture, so his comes after it
    const [W, H] = [w * dots, h * dots].map(Math.round); if (into.width !== W || into.height !== H) { into.width = W; into.height = H; }
    into.getContext('2d').drawImage(canvas, 0, canvas.height - H, W, H, 0, 0, W, H); return { say: drawn.say?.show > 0.5 ? drawn.say.text : null };
  };
  /** Its camera, by a word; and gone: the next time it begins where the lift is learned from. */
  const peekTurn = (name) => { if (on) besideHim.around.turn(on, name, OPENS[on] ? openOf(on) : mainOf(on), front(), LIGHTS[on]?.front && 2); }, peekOff = () => { besideHim.around.clear(); for (const p of besideHim.hands.values()) p?.clear(); };
  /** Where something is at k of the rep: the weight or a joint. */
  const placed = (l, name, k) => { if (name === 'weight') return penOf(l, k); const [side, joint] = name.split('.'), { joints } = held(l, k, null); return [...(joint ? joints[side][joint] : joints[side])]; };
  /** The middle of what he holds, at k of the rep. */
  const penOf = (l, k) => { const sec = secondAt(k, false, l.clock, l.own), s = l.solved(sec); return [...(l.gear(s, sec).bell?.at ?? s.grip.R.at)]; };
  const goingBack = (l, sec) => { const s = sec % l.own.reduce((a, b) => a + b, 0); return s > l.own[0] + l.own[1] / 2 && s < l.own[0] + l.own[1] + l.own[2] + l.own[3] / 2; };
  const shown = (o) => { canvas.style.opacity = o; if (marks) marks.style.opacity = o; };
  /** The lines over the picture, or none: sharp on any screen, and nothing is touched while there is nothing to show. */
  let lines = false;
  const draws = (w, h, how) => {
    if (!marks || (!how && !lines)) return; const dots = Math.min(globalThis.devicePixelRatio || 1, 2), [W, H] = [w * dots, h * dots].map(Math.round), x = marks.getContext('2d');
    if (marks.width !== W || marks.height !== H) { marks.width = W; marks.height = H; } else marks.width = W; // set again: empty, whatever was drawn
    lines = Boolean(how); marks.style.visibility = lines ? '' : 'hidden'; if (how) { x.setTransform(dots, 0, 0, dots, 0, 0); how(x); }
  };
  const draw = (want, { width, height, room = [0.04, 0.04, 0.05, 0.04], by = 0, mirrored = false }) => {
    if (!lifts[want.ex]) throw new Error(`${want.ex} is not on the stage`);
    if (by > 0 && calm) { if (size !== `${width}x${height}` || on !== want.ex) beat.next(); by = beat.due(by); if (!by) return; } // the picture that is up stays up
    const lb = want.lb || null, fixed = Boolean(lb && want.fixed), new_ = on !== null && (on !== want.ex || weight !== lb || small !== fixed), jumps = on === want.ex && cuts(was, want);
    if (size !== `${width}x${height}`) { size = `${width}x${height}`; stage.size(width, height); }
    if ((new_ || jumps) && by > 0) { fade = Math.max(0, fade - by / FADE.out); if (fade > 0) { shown(fade); if (was) show(was, { width, height, room }); return; } }
    if (new_ || on === null) turnTo(want.ex, lb, fixed); else fade = Math.min(1, fade + by / FADE.back);
    shown(fade); stage.mirrored(mirrored); turnedRound = mirrored; was = want; frame = { width, height, room }; show(want, { ...frame, by });
  };
  /**
   * Where the light goes in the picture that is up now: the joint the lit step names and what is drawn there (rounds.js mark), in shares of the picture, or null
   * between two steps. @returns {{at: number[], guide: number[][][], line: number[][][], fan: number[][]|null, label: {at: number[], text: string}|null, grow: string}|null}
   */
  const light = () => {
    const r = last?.round, step = r && r.step >= 0 ? partsOf(last.ex)[r.step] : null; if (!step || fade < 1) return null;
    const l = lifts[last.ex], s = last.solved, m = step.mark({ s, good: held(l, step.at, 1), loose: held(l, 0, 0), path: l.path, share: r.share }), on = (list) => list.map((x) => x.map(stage.project));
    return { at: stage.project(step.spot(s)), guide: on(m.guide), line: on(m.line), fan: m.fan ? m.fan.map(stage.project) : null, label: m.label ? { ...m.label, at: stage.project(m.label.at) } : null, grow: step.grow };
  };
  /** Where a set's cue is on him in the picture that is up now (set-spots.js), in shares of the picture, or null. Only from the set's own view: the marks are made for it. The other arm is the same picture turned over on the page (strength-set.css). */
  const spot = (name) => { const at = last && !last.round && !last.turned && fade >= 1 ? SET_SPOTS[last.ex]?.[name] : null, on = (p) => { const [u, v] = stage.project(p); return [turnedRound ? 1 - u : u, v]; }; if (!at) return null; const p = at.at(last.solved), l = at.line(last.solved); return { at: (Array.isArray(p[0]) ? p : [p]).map(on), line: (Array.isArray(l[0][0]) ? l : [l]).map((x) => x.map(on)) }; };
  /**
   * One more lift, while he stands there or before. Its first picture takes the longest (its gear goes to the graphics card), so it is drawn here,
   * between two pictures of the lift he is doing: nobody sees it.
   */
  const add = async (id) => {
    if (lifts[id]) return;
    const mine = await build(id); if (on) lifts[on].use(true); // a lift's own gear comes out as it is built
    await turn(); lifts[id] = mine; if (!frame) return;
    const kept = { on, weight, small, was, last, frame, fade };
    turnTo(id, weight ?? 25, small); for (const k of [0, 1]) show({ ex: id, k, back: false }, frame);
    lifts[id].use(false); if (kept.on) turnTo(kept.on, kept.weight, kept.small); ({ on, weight, small, was, last, frame, fade } = kept); again();
  };
  /** Where he and his weight go in a whole rep of the lift that is on, from where the camera is now: points along his limbs, shares of the picture. */
  const reach = () => (on && last ? [0, 0.5, 1].flatMap((k) => limbsOf(held(lifts[on], k, null)).map(stage.project)) : []);
  /** The last picture once more. */
  const again = () => was && show(was, frame);
  /**
   * Draw every lift once, so that nothing is built or compiled during a set, and see how long a picture takes, ms (each()).
   * The page gets a turn after each lift. The first lift tells: slower than `most` by far, and the rest isn't tried.
   * Where the film man is what makes it slow, the drawn one takes over and is tried instead.
   */
  const tryOut = (o) => tryBoth(() => tryOnce(o), o.most, plainer);
  /** The drawn man from here on, where the film man is too much. @returns {boolean} false: he already is the drawn one */
  const plainer = () => { if (!filmMan) return false; stage.be(null); filmMan = false; return true; };
  const tryOnce = async ({ width, height, dots = null, pictures = 8, most = Infinity }) => {
    if (dots) stage.renderer.setPixelRatio(dots);
    const gl = stage.renderer.getContext(), dot = new Uint8Array(4), at = { width, height }, wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot), put = (ex, k) => draw({ ex, lb: weight ?? 25, k, back: false }, at), one = (ex, k) => each(() => put(ex, k), wait, 1);
    let ms = 0; turnTo(ids[0], weight ?? 25, false); await stage.warm();
    for (const ex of ids) { one(ex, 0); one(ex, 1); ms = one(ex, 0.5); if (ms > most * 3) return ms; await turn(); }
    return each((i) => put(ids.at(-1), i / pictures), wait, pictures);
  };
  const front = () => (on ? frontOf(lifts[on]) : 0);
  const turn_ = (name) => on && around.turn(on, name, homeOf(on), front(), LIGHTS[on]?.front && 2), drag = (way) => { beat.next(); return on && around.drag(on, turnedRound ? [-way[0], way[1]] : way, homeOf(on)); }, zoom = (by) => on && around.zoom(on, by, homeOf(on));
  /** He leaves the stage. from: how much of him there is to begin with when he comes back: 1, or 0 to come up out of the dark. */
  const away = (from = 1) => { on = null; draws(1, 1, null); was = null; fade = from; for (const l of Object.values(lifts)) l.use(false); };
  /** The lesson for a lift, as a clock (tour.js). */
  const lesson = (ex, o) => (lifts[ex] ? tourOf(ex, o) : null);
  /** The slow rounds that fit in the rest there is, as a clock (rounds.js). */
  const rounds = (ex, { getsOn = false, ...o } = {}) => (lifts[ex] ? roundsOf(ex, { ...o, way: (getsOn && WAY_IN[ex]?.taught && wayOf(ex)?.total) || 0 }) : null);
  return { opens: (ex) => Boolean(OPENS[ex]), draw, peek, peekTurn, peekOff, turn: turn_, drag, zoom, looking: () => (on ? around.now(on) : null), lesson, rounds, light, spot, reach, again, add, tryOut, plainer, filmed: () => filmMan, calm: (yes) => { calm = yes; beat.next(); }, away, stage, lifts, at: () => last, stop: () => stage.renderer.dispose() };
}
