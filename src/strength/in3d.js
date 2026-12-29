/**
 * The 3D lifter in place of the flat figure, in a set and in the rest before one. On since the lander took it (IN_3D), and never needed: it is loaded
 * before the workout starts, and the moment it fails to load, loses the graphics card, throws, or draws too slowly, the flat figure is back
 * in the same picture and stays for the rest of the workout. Nothing here is asked by the count, the voices or the saving.
 *
 *   IN_3D       the switch for everybody. In the address, for one page: ?lifter=3d, ?lifter=flat, and ?lifter=3d-any (3D however slow: for
 *               the checks, on machines with no graphics card)
 *   MOVED       the lifts he does in 3D: every one in library.js (a test holds a new lift to it). A lift that isn't here shows the flat figure.
 *   prepare(ids)            load and warm up, the first lift first; again with other lifts: only what is new, and those before what was still waiting
 *   early()                 while the page itself is still on its way: his skin painted on other threads, the longest of his own waits (strength.html calls it)
 *   coming(ex)              he is on his way for this lift: show a calm sign, not the flat figure
 *   paint(host, want, ms)   true: he is drawn in host. false: draw the flat figure
 *   lessonOf(ex, o)         the lesson for a lift, the camera going round to its technique (../lifter3d/tour.js), or null: the flat film then
 *   turnView(name) dragView([right, down]) zoomView(by)   the camera round him (../lifter3d/around.js): the lift that is on, till viewNow() is null again
 *   showBeside(o) turnBeside(name)   a second, small picture of the lift that is on (peek-ui.js), and its camera
 *   figures()               his own times on this device, for the report the lifter can copy (buddy-log.js)
 *   state()                 { on, ready, why, loadMs, frameMs, fps }, for the checks and the report on a machine
 */
import { setWears, wears } from './wears.js';
import { cutAt, framed } from './frame.js';

export const IN_3D = true;
export const MOVED = [
  'split-squat', 'rfe-split-squat', 'rfe-1half', 'goblet-squat', 'db-squat', 'bodyweight-squat', 'reverse-lunge', 'leg-extension', 'leg-curl', 'calf-raise', 'calf-raise-bw',
  'rdl', 'ez-rdl', 'sl-rdl', 'db-hip-thrust', 'ez-hip-thrust', 'glute-bridge', 'reverse-crunch', 'dead-bug',
  'db-bench', 'incline-press', 'close-press', 'floor-press', 'ez-floor-press', 'push-up', 'seated-ohp', 'ohp', 'ez-ohp',
  'lateral-raise', 'lean-lateral-raise', 'band-lateral-raise', 'triceps', 'skull-crusher', 'kickback',
  'row', 'cs-row', 'ez-row', 'band-row', 'band-pull-apart', 'face-pull', 'rear-delt-fly',
  'curl', 'hammer-curl', 'incline-curl', 'preacher-curl', 'ez-curl', 'ez-reverse-curl', 'band-curl',
];

/** Slower than this for SLOW_FOR pictures in a row, on average, and the flat figure takes over, ms a picture: about 30 a second. */
export const SLOW_MS = 1000 / 29;
export const SLOW_FOR = 45;
/** One long wait (another program, the page starting to load something) counts for no more than this, ms. */
const LONGEST = 250;
/** As wide as this beyond its place on each side, so the sideways nudges of the figure (strength-wide.css) never show an edge; the picture has faded out by then. */
const OVER = 0.06;

/** Is the picture coming too slowly? add(ms since the last one) answers true once it has been. No page here, so a test can ask it. */
export function slowness(most = SLOW_MS, over = SLOW_FOR) {
  let list = [], sum = 0;
  return {
    add(ms) { const x = Math.min(ms, LONGEST); list.push(x); sum += x; if (list.length > over) sum -= list.shift(); return list.length === over && sum / over > most; },
    mean: () => (list.length ? sum / list.length : 0),
    clear() { list = []; sum = 0; },
  };
}
/** @param {string} [search] the address's own part @returns {'off'|'on'|'any'} */
export function asked(search = globalThis.location?.search, on = IN_3D) {
  const v = new URLSearchParams(search ?? '').get('lifter');
  return v === '3d-any' ? 'any' : v === '3d' ? 'on' : v === 'flat' ? 'off' : on ? 'on' : 'off';
}

let mode = null; let live = null; let canvas = null; let marks = null; let why = ''; const ids = new Set(); let wanted = []; let loading = null; let was = 0; let shot = null;
const took = { loadMs: 0, frameMs: 0, loads: 0 };
const seen = { openMs: 0, at: 0, card: '', quality: '', pictures: 0, ms: 0, slow: 0 };
/** A picture this late is one the eye catches, ms. */
const LATE_MS = 50;
const pace = slowness();

/** Back to the flat figure for good (until the page opens again). The graphics card's own things are let go when there is time. */
function stop(reason) {
  if (why) return;
  why = String(reason?.message ?? reason);
  const [l, c, m] = [live, canvas, marks];
  live = null; canvas = null; marks = null;
  try { c?.remove(); m?.remove(); } catch { /* the page is going away */ }
  setTimeout(() => { try { l?.stop(); } catch { /* it is gone already */ } }, 0);
}
globalThis.document?.addEventListener?.('visibilitychange', () => pace.clear());

/**
 * How he stands in his place: words on both sides of him where the screen is wide, else all of it is his. over: how far the picture
 * reaches past that place on each side; on an upright phone there is nothing beside it, and a picture past the edge makes the page slide sideways.
 * beside: the page left and right of his place, px. His room goes on behind the words there, to the page's own edges; in a small box of its
 * own it read as a picture stuck on (Dec 25).
 * over: the page over and under his place, px, where it is one part of the workout's frame (lift-frame.css): his room fills the frame, so it
 * stays the same when his place in it changes. up, tall: how far the picture reaches over his place, and its height, of his place's own.
 * @param {number} w @param {number} h @param {number[]} [beside] @param {number[]} [above] over and under
 */
export function roomIn(w, h, beside = [0, 0], above = [0, 0]) {
  const page = w + beside[0] + beside[1];
  if (page > w + 1) {
    const past = beside.map((b) => (b + OVER * page) / w), all = 1 + past[0] + past[1], [up, down] = above.map((v) => v / h), tall = 1 + up + down;
    return { over: past[0], all, up, tall, room: [past[0] / all, past[1] / all, (down + 0.05) / tall, (up + 0.05) / tall] };
  }
  const wide = w > h * 1.2, over = wide ? OVER : 0;
  const side = wide ? Math.min(0.2, 230 / w) : 0.03;
  return { over, all: 1 + 2 * over, up: 0, tall: 1, room: [side, side, 0.05, 0.05].map((v, i) => (i < 2 ? (v + over) / (1 + 2 * over) : v)) };
}
/** Where the frame puts him at the page's edge, his own side of the picture fades late: a head bent over a bench would go with it. [left, right] shares of the picture, as it is before it is turned round. */
const FRAMED = [[10, 24], [6, 11]]; // the picture ends OVER past the page, and the page cuts it there: it is gone by then
/** The picture's edges: its room fades out into the page's own dark. On an upright phone he fills it from side to side, so there it fades only in the room that is left free: a knee or the end of the bench must not go with it. */
export const fade = (wide, sides = null, over = [0, 8]) => ['to right', 'to bottom'].map((way, i) => { const [[a, b], [c, d]] = i ? [over, [0, 8]] : sides ?? (wide ? [[10, 24], [10, 24]] : [[0, 3], [0, 3]]); return `linear-gradient(${way}, transparent ${a}%, #000 ${b}%, #000 ${100 - d}%, transparent ${100 - c}%)`; }).join(', ');
/** Put the canvas in its place, again only when that place changes. */
/** near: they came closer (0..1): then he would stand behind the lift's name, so the picture ends under it. */
function place(c, { over, all, up, tall }, mirrored, near = 0) {
  const at = `${[over, all, up, tall, near].map((v) => v.toFixed(4)).join(' ')} ${mirrored}`;
  if (c.dataset.over === at) return;
  c.dataset.over = at;
  for (const n of [c, marks]) if (n) Object.assign(n.style, { left: `${-over * 100}%`, width: `${all * 100}%`, top: `${-up * 100}%`, height: `${tall * 100}%` });
  c.style.maskImage = fade(over > 0, tall > 1 ? (mirrored ? FRAMED.toReversed() : FRAMED) : null, near && tall > 1 ? [near * (up / tall) * 92, 8 + near * (up / tall) * 100].map((v) => Math.round(v * 10) / 10) : undefined);
}
/** The page round his place: [left, right], then [over, under] where the frame has it. The other arm is the same picture the other way round, so there the sides change places too. */
function besides(host, { left, right, top, bottom }, mirrored) {
  const own = host.closest?.('#live, #summary'), page = own?.getBoundingClientRect(), gone = own?.scrollTop ?? 0;
  if (!page || page.width <= page.height * 1.2) return []; // upright he has all of it
  const both = [Math.max(0, left - page.left), Math.max(0, page.right - right)];
  return [mirrored ? both.reverse() : both, framed() ? [Math.max(0, top - page.top + gone), Math.max(0, page.bottom - bottom - gone)] : [0, 0]];
}


/** Is there a real graphics card? Asked before anything is fetched: a machine that draws 3D with its processor would stand still for seconds just to find out. @returns {string} what is wrong, or '' */
export function noCard(make = () => document.createElement('canvas')) {
  const gl = make().getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!gl) return 'no graphics card for 3D';
  const info = gl.getExtension('WEBGL_debug_renderer_info'), name = seen.card = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '');
  gl.getExtension('WEBGL_lose_context')?.loseContext(); // a page may hold only so many
  return /swiftshader|llvmpipe|software|basic render/i.test(name) ? `3D would be drawn by the processor (${name.slice(0, 60)})` : '';
}

/** A phone held in a hand: a smaller shadow and floor, that nobody can tell on a screen that size (stage.js QUALITY). */
const handheld = () => Boolean(globalThis.matchMedia?.('(pointer: coarse)').matches) && Math.min(globalThis.screen?.width ?? 9999, globalThis.screen?.height ?? 9999) < 600;

/** The card, looked at once a page: what is wrong with it, or ''. */
let looked = null;
const card = () => (looked ??= noCard());

/** Him, the room and one lift: from here on he can be drawn. */
async function load(first) {
  const from = performance.now();
  const c = Object.assign(document.createElement('canvas'), { className: 'st-3d' });
  Object.assign(c.style, { position: 'absolute', top: '0', height: '100%', display: 'block', maskComposite: 'intersect' });
  c.addEventListener('webglcontextlost', () => stop('the graphics card let go'));
  // all of it at once: one file asking for the next costs a phone a trip over the network each time
  const at = '../lifter3d/', [{ makeLive }] = await Promise.all([import('../lifter3d/live.js'), import('../lifter3d/body.js').then((m) => m.theBody()), import('../lifter3d/painting.js').then((m) => m.paintings()),
    ...['index', 'move', 'gear', 'where', 'shades', 'family-presses', first].map((f) => import(`${at}lifts/${f}.js`))]);
  first = wanted.find((id) => !ids.has(id)) ?? first; // another day picked while all this came over the network: that day's lift is built, not the old one's
  const m = Object.assign(document.createElement('canvas'), { className: 'st-3d-lines' }); // the lines of a lesson, over him
  Object.assign(m.style, { position: 'absolute', top: '0', height: '100%', display: 'block', pointerEvents: 'none' });
  seen.quality = handheld() ? 'phone' : 'laptop';
  const l = await makeLive(c, [first], { quality: seen.quality, outfit: wears(), marks: m, font: getComputedStyle(document.body).fontFamily });
  if (why) return l.stop();
  const size = { width: Math.round(innerWidth * (1 + 2 * OVER)), height: innerHeight };
  const most = mode === 'any' ? Infinity : SLOW_MS;
  let ms = await l.tryOut({ ...size, most });
  if (ms > SLOW_MS * 0.6 && ms < most * 3) ms = await l.tryOut({ ...size, dots: 1, most }); // a plainer picture before none
  if (why) return l.stop();
  took.frameMs = Math.round(ms * 10) / 10;
  took.loads += 1;
  took.loadMs = Math.round(performance.now() - from);
  if (ms > SLOW_MS && mode !== 'any') { l.stop(); return stop(`a picture takes ${Math.round(ms)} ms`); }
  live = l; canvas = c; marks = m; l.away(); ids.add(first); pace.clear();
  seen.openMs = performance.now(); seen.at = Date.now();
}
/** Everything that is wanted, one lift after the other: the one that is wanted first is always next. */
async function loadAll() {
  if (!live && mode !== 'any') { const none = card(); if (none) return stop(none); }
  for (let next; !why && (next = wanted.find((id) => !ids.has(id))); ) {
    if (!live) await load(next);
    else { await live.add(next); if (live) ids.add(next); }
  }
}

/** Start painting his skin before the page is here: it needs nothing else, and all else he waits for is still on the line. Where he won't be shown, nothing is painted. */
export async function early({ look = card, paint: skin = () => import('../lifter3d/painting.js').then((m) => m.paintings()) } = {}) {
  mode ??= asked();
  if (mode === 'off' || (mode !== 'any' && look())) return false;
  await skin();
  return true;
}
/** Load what today's lifts need, before the workout. It is all right to call it often, and never to wait for it. */
export function prepare(lifts) {
  mode ??= asked();
  if (mode === 'off' || why) return Promise.resolve();
  const want = [...new Set(lifts)].filter((id) => MOVED.includes(id));
  if (want.length) wanted = want;
  if (wanted.every((id) => ids.has(id))) return loading ?? Promise.resolve();
  return (loading ??= loadAll().catch(stop).finally(() => { loading = null; }));
}

/**
 * @param {HTMLElement} host the figure's place @param {object|null} want what live.js draws: { ex, lb, sec, tempo } or { ex, lb, k, back } @param {number} by ms since the last picture
 * @param {{mirrored?: boolean}} [o] @returns {boolean} false: the flat figure, please
 */
export function paint(host, want, by, { mirrored = false } = {}) {
  if (!live || !want || !ids.has(want.ex)) return false;
  try {
    const now = performance.now();
    if (canvas.parentNode !== host) {
      const waited = Boolean(host.querySelector?.('.st-coming')); // then he comes up out of the dark, where the sign was
      host.replaceChildren(canvas, marks); live.away(waited ? 0 : 1); pace.clear(); was = 0;
    }
    if (was) { const gap = Math.min(now - was, LONGEST); seen.pictures += 1; seen.ms += gap; if (gap > LATE_MS) seen.slow += 1; }
    if (was && pace.add(now - was) && mode !== 'any' && !lighter()) { stop(`${Math.round(1000 / pace.mean())} pictures a second`); return false; }
    was = now;
    const at = host.getBoundingClientRect(), { width: w, height: h } = at; // as it is on the glass: the page is zoomed for a TV (strength.css), and clientWidth doesn't know
    if (w < 2 || h < 2) return true;
    const how = roomIn(w, h, ...besides(host, at, mirrored));
    place(canvas, how, mirrored, Math.min(1, live.at()?.near ?? 0));
    const cut = how.tall > 1 ? cutAt(want.ex) : 0;
    shot = { width: Math.round(w * how.all), height: Math.round(h * how.tall), room: cut ? [...how.room, cut] : how.room, mirrored };
    small(want, by, mirrored);
    live.draw({ ...want, lone: host.closest?.('#live')?.dataset.wired !== 'true' }, { ...shot, by, mirrored });
    breathe(host, live.at()?.breath, by);
    return true;
  } catch (e) {
    stop(e);
    return false;
  }
}
/**
 * The small picture beside him (peek-ui.js), drawn first, on a corner of his own canvas, every other time: twice the work for every picture would slow the lifter they keep time with.
 * Whatever goes wrong in it costs only itself. ask(ms) answers { ex, k, back, into, width, height } or null: it is over; tell(answer): what live.js peek() said; gone(): it could not be drawn.
 */
let extra = null, odd = 0;
export const showBeside = (o) => { extra = o; odd = 0; live?.peekOff?.(); };
/** @returns {boolean} there was a small picture, and now there is not: he may have his pace back */
function lighter() { if (!extra) return false; const o = extra; showBeside(null); pace.clear(); o.gone?.(); return true; }
function small(want, by, mirrored) {
  if (!extra || !live.peek) return;
  odd += by; const mine = extra.frame = !extra.frame; if (!mine) return;
  const ms = odd, ask = extra.ask(ms); odd = 0; if (!ask || ask.ex !== want.ex) return;
  try { live.stage.mirrored(mirrored); const { into, width, height, ...how } = ask, said = live.peek(how, { into, width, height, by: ms }); if (said && extra) extra.tell?.(said); } catch { lighter(); }
}
/** Seconds the floor line takes to follow his breath, most of the way: softer than the breath itself. */
const FOLLOW = 0.35;
let air = 1, told = '';
/** The line he stands on goes with his breath (strength-set.css): 1 full, 0 let go. */
function breathe(host, to, by) {
  if (to == null) return;
  air += (to - air) * (1 - Math.exp(-Math.max(0, by) / 1000 / FOLLOW));
  const now = air.toFixed(2);
  if (now !== told) host.parentNode?.style?.setProperty('--breath', told = now);
}
/** The lesson for this lift as a clock, if he can be drawn right now. @param {string} ex @param {object} [o] tour.js tourOf */
export const lessonOf = (ex, o) => (has(ex) ? live.lesson(ex, o) : null);
/** The slow rounds of a lift's steps as a clock (../lifter3d/rounds.js), if he can be drawn right now and the lift has them. @param {string} ex @param {object} [o] roundsOf */
export const roundsNow = (ex, o) => (has(ex) ? live.rounds(ex, o) : null);
/** Where the light of the slow rounds goes (../lifter3d/live.js light()), with every point where it is on the window, px; null while there is none, or no 3D. */
export function lightNow() {
  const l = canvas?.isConnected ? live?.light() : null; if (!l) return null;
  const b = canvas.getBoundingClientRect(), on = ([u, v]) => [b.left + u * b.width, b.top + v * b.height], all = (list) => list.map((x) => x.map(on));
  return { ...l, at: on(l.at), guide: all(l.guide), line: all(l.line), fan: l.fan?.map(on) ?? null, label: l.label && { ...l.label, at: on(l.label.at) } };
}
/** Look at him from another side (../lifter3d/around.js NAMES), by a word or by hand. @returns {boolean} he is there to be turned */
export const turnView = (name) => (canTurn() ? (live.turn(name), true) : false);
export const dragView = (way) => (canTurn() ? (live.drag(way), true) : false);
export const zoomView = (by) => (canTurn() ? (live.zoom(by), true) : false);
export const canTurn = () => Boolean(live?.turn && canvas?.isConnected && live.at());
/** The same words for the small picture, while there is one. @returns {boolean} there is */
export const turnBeside = (name) => (extra && live?.peekTurn ? (live.peekTurn(name), true) : false);
/** The view they picked for the lift that is on, or null: the camera has its own. */
export const viewNow = () => (canTurn() ? live.looking() : null);
/** Where a set's cue is on him now, on the window, px (../lifter3d/set-spots.js); null with no 3D. @param {string} name */
export function spotNow(name) {
  const s = canvas?.isConnected ? live?.spot(name) : null; if (!s) return null;
  const b = canvas.getBoundingClientRect(), on = ([u, v]) => [b.left + u * b.width, b.top + v * b.height];
  return { at: s.at.map(on), line: s.line.map((l) => l.map(on)) };
}
/** Where he goes in a whole rep, on the window, px (../lifter3d/live.js reach); none with no 3D. For tools/lifter3d/around-app.mjs --buttons. */
export function reachNow() { if (!canTurn() || !live.reach) return []; const b = canvas.getBoundingClientRect(); try { return live.reach().map(([u, v]) => [b.left + (shot?.mirrored ? 1 - u : u) * b.width, b.top + v * b.height]); } catch { return []; } } // a place for buttons is never worth his picture
/** Does the camera begin a set of it at his side and then go round (../lifter3d/spots.js OPENS)? */
export const goesRound = (ex) => Boolean(live?.opens(ex));
/** Is he on his way for this lift? Then the flat figure isn't shown first, only to be swapped for him. */
export const coming = (ex) => Boolean(loading && !why && !has(ex) && wanted.includes(ex));
/** Can this lift be drawn right now? */
export const has = (ex) => Boolean(live && ids.has(ex));
/**
 * How it went here, or null while he is switched off or nobody asked for him. ready: seconds after the page opened, and at: that moment on the
 * clock; tried: one picture finished by the card, ms; shown and gap: how many pictures he had and how far apart, ms; late: how many in a hundred the eye catches.
 */
export function figures() {
  if (!mode || mode === 'off') return null;
  const one = (v) => Math.round(v * 10) / 10, { pictures: n } = seen;
  return { ready: seen.at ? one(seen.openMs / 1000) : null, at: seen.at || null, load: one(took.loadMs / 1000), tried: took.frameMs, quality: seen.quality, card: seen.card.slice(0, 80), shown: n, gap: n ? one(seen.ms / n) : null, late: n ? one((100 * seen.slow) / n) : null, flat: why };
}
export const state = () => ({ on: mode, ready: Boolean(live), why, ...took, fps: pace.mean() ? Math.round(1000 / pace.mean()) : 0, now: live?.at() ?? null, shot });
/** The picture on screen once more, for the check that takes a photo of it. */
/** A tank or bare: from here on, and at once on the lifter who is already loaded. */
export const dress = (top) => { const now = setWears(top); live?.stage.lifter.wear(now); live?.again(); return now; };
export const again = () => live?.again();
/** How far the rep on screen is, 0..1, and whether it is on its way back. */
export function where() {
  const now = live?.at(); if (!now) return { k: 0, back: false };
  const { clock, own } = live.lifts[now.ex];
  return { k: clock(now.sec), back: now.sec > own[0] + own[1] };
}
