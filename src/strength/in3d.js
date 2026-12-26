/**
 * The 3D lifter in place of the flat figure, in a set and in the rest before one. On since the lander took it (IN_3D), and never needed: it is loaded
 * before the workout starts, and the moment it fails to load, loses the graphics card, throws, or draws too slowly, the flat figure is back
 * in the same picture and stays for the rest of the workout. Nothing here is asked by the count, the voices or the saving.
 *
 *   IN_3D       the switch for everybody. In the address, for one page: ?lifter=3d, ?lifter=flat, and ?lifter=3d-any (3D however slow: for
 *               the checks, on machines with no graphics card)
 *   MOVED       the lifts he does in 3D: every one in library.js (a test holds a new lift to it). A lift that isn't here shows the flat figure.
 *   prepare(ids)            load and warm up; again with other lifts: only what is new
 *   paint(host, want, ms)   true: he is drawn in host. false: draw the flat figure
 *   lessonOf(ex, o)         the lesson for a lift, the camera going round to its technique (../lifter3d/tour.js), or null: the flat film then
 *   state()                 { on, ready, why, loadMs, frameMs, fps }, for the checks and the report on a machine
 */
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

let mode = null; let live = null; let canvas = null; let marks = null; let why = ''; let ids = new Set(); let loading = null; let was = 0; let shot = null;
const took = { loadMs: 0, frameMs: 0, loads: 0 };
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
 * @param {number} w @param {number} h @param {number[]} [beside]
 */
export function roomIn(w, h, beside = [0, 0]) {
  const page = w + beside[0] + beside[1];
  if (page > w + 1) {
    const past = beside.map((b) => (b + OVER * page) / w), all = 1 + past[0] + past[1];
    return { over: past[0], all, room: [past[0] / all, past[1] / all, 0.05, 0.05] };
  }
  const wide = w > h * 1.2, over = wide ? OVER : 0;
  const side = wide ? Math.min(0.2, 230 / w) : 0.03;
  return { over, all: 1 + 2 * over, room: [side, side, 0.05, 0.05].map((v, i) => (i < 2 ? (v + over) / (1 + 2 * over) : v)) };
}
/** The picture's edges: its room fades out into the page's own dark. On an upright phone he fills it from side to side, so there it fades only in the room that is left free: a knee or the end of the bench must not go with it. */
export const fade = (wide, right = wide) => ['to right', 'to bottom'].map((way, i) => { const side = (w) => (i ? [0, 8] : w ? [10, 24] : [0, 3]), [a, b] = side(wide), [c, d] = side(right); return `linear-gradient(${way}, transparent ${a}%, #000 ${b}%, #000 ${100 - d}%, transparent ${100 - c}%)`; }).join(', ');
/** Put the canvas in its place, again only when that place changes. */
function place(c, over, all) {
  const at = `${over.toFixed(4)} ${all.toFixed(4)}`;
  if (c.dataset.over === at) return;
  c.dataset.over = at;
  for (const n of [c, marks]) if (n) Object.assign(n.style, { left: `${-over * 100}%`, width: `${all * 100}%` });
  c.style.maskImage = fade(over > 0, all - 1 - over > 0.15); // at the page's own edge there is nothing beside him to fade into
}
/** The page on either side of his place. The other arm is the same picture the other way round, so there the sides change places too. */
function besides(host, { left, right }, mirrored) {
  const page = host.closest?.('#live')?.getBoundingClientRect();
  if (!page || page.width <= page.height * 1.2) return [0, 0]; // upright he has all of it
  const both = [Math.max(0, left - page.left), Math.max(0, page.right - right)];
  return mirrored ? both.reverse() : both;
}


/** Is there a real graphics card? Asked before anything is fetched: a machine that draws 3D with its processor would stand still for seconds just to find out. @returns {string} what is wrong, or '' */
export function noCard(make = () => document.createElement('canvas')) {
  const gl = make().getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!gl) return 'no graphics card for 3D';
  const info = gl.getExtension('WEBGL_debug_renderer_info'), name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '');
  gl.getExtension('WEBGL_lose_context')?.loseContext(); // a page may hold only so many
  return /swiftshader|llvmpipe|software|basic render/i.test(name) ? `3D would be drawn by the processor (${name.slice(0, 60)})` : '';
}

async function load(want) {
  const from = performance.now();
  if (mode !== 'any') { const none = noCard(); if (none) return stop(none); }
  const c = Object.assign(document.createElement('canvas'), { className: 'st-3d' });
  Object.assign(c.style, { position: 'absolute', top: '0', height: '100%', display: 'block', maskComposite: 'intersect' });
  c.addEventListener('webglcontextlost', () => stop('the graphics card let go'));
  const { makeLive } = await import('../lifter3d/live.js');
  const m = Object.assign(document.createElement('canvas'), { className: 'st-3d-lines' }); // the lines of a lesson, over him
  Object.assign(m.style, { position: 'absolute', top: '0', height: '100%', display: 'block', pointerEvents: 'none' });
  const l = await makeLive(c, want, { marks: m, font: getComputedStyle(document.body).fontFamily });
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
  const old = live;
  live = l; canvas = c; marks = m; ids = new Set(want); pace.clear();
  setTimeout(() => { try { old?.stop(); } catch { /* it is gone already */ } }, 0);
}

/** Load what today's lifts need, before the workout. It is all right to call it often, and never to wait for it. */
export function prepare(lifts) {
  mode ??= asked();
  if (mode === 'off' || why) return Promise.resolve();
  const want = [...new Set(lifts)].filter((id) => MOVED.includes(id));
  if (!want.length || want.every((id) => ids.has(id))) return loading ?? Promise.resolve();
  loading = (loading ?? Promise.resolve()).then(() => (why || want.every((id) => ids.has(id)) ? null : load(want))).catch(stop);
  return loading;
}

/**
 * @param {HTMLElement} host the figure's place @param {object|null} want what live.js draws: { ex, lb, sec, tempo } or { ex, lb, k, back } @param {number} by ms since the last picture
 * @param {{mirrored?: boolean}} [o] @returns {boolean} false: the flat figure, please
 */
export function paint(host, want, by, { mirrored = false } = {}) {
  if (!live || !want || !ids.has(want.ex)) return false;
  try {
    const now = performance.now();
    if (canvas.parentNode !== host) { host.replaceChildren(canvas, marks); live.away(); pace.clear(); was = 0; }
    if (was && pace.add(now - was) && mode !== 'any') { stop(`${Math.round(1000 / pace.mean())} pictures a second`); return false; }
    was = now;
    const at = host.getBoundingClientRect(), { width: w, height: h } = at; // as it is on the glass: the page is zoomed for a TV (strength.css), and clientWidth doesn't know
    if (w < 2 || h < 2) return true;
    const { over, all, room } = roomIn(w, h, besides(host, at, mirrored));
    place(canvas, over, all);
    shot = { width: Math.round(w * all), height: Math.round(h), room };
    live.draw(want, { ...shot, by, mirrored });
    breathe(host, live.at()?.breath, by);
    return true;
  } catch (e) {
    stop(e);
    return false;
  }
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
/** Can this lift be drawn right now? */
export const has = (ex) => Boolean(live && ids.has(ex));
export const state = () => ({ on: mode, ready: Boolean(live), why, ...took, fps: pace.mean() ? Math.round(1000 / pace.mean()) : 0, now: live?.at() ?? null, shot });
/** The picture on screen once more, for the check that takes a photo of it. */
export const again = () => live?.again();
/** How far the rep on screen is, 0..1, and whether it is on its way back. */
export function where() {
  const now = live?.at(); if (!now) return { k: 0, back: false };
  const { clock, own } = live.lifts[now.ex];
  return { k: clock(now.sec), back: now.sec > own[0] + own[1] };
}
