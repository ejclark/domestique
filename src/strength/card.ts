/**
 * A lift drawn flat, from its move file (moves/<id>.js): its poses by name ("cards") and every moment of the rep between them.
 *   setup, start, bottom, up, mistake; with starts: 'bottom' (rows, curls, raises: the rep begins low) setup, start, top, down, mistake
 * A card with view: 'front' is drawn from the front (figure-views.ts); a move's scale (0.8) shrinks the figure, its kit and marks
 * toward the floor's middle so a standing overhead press fits. A Set up may be steps (cards.setup.frames: [{ pose, say }, ...]):
 * the earlier ones are 'setup-1', 'setup-2', ..., the last keeps the id 'setup'. A move may add a finish card, the way out after
 * the last rep. A lift's words are its cues (teaching/); the page that shows them is how-show.ts. Here a picture is a list of
 * primitives (figure.ts) in a 200 x 200 square, turned into SVG here and into PNG by tools/strength/frames.mts.
 *
 * Modes: 'demo' (the moving figure: of what a card draws over the body only its lime marks stay) and 'thumb' (all of it). A number
 * 0..1 instead of a card id is a frame of the rep, start (0) to the far end (1). ring: body parts to circle.
 */
import { GEAR } from './rig.ts';
import { FLOOR, PALETTE, joints, body, muscle, fault, depthLine, partPoint, ghost, worn } from './figure.ts';
import { gripOf } from './grips.ts';
import './look.ts'; // which look the figure wears
import { tween, tweenFront } from './tween.ts';
import { frontJoints, frontBody, frontMuscle, frontFault, frontPart } from './figure-views.ts';

const TITLE = { setup: 'Set up', start: 'Start', bottom: 'Bottom', top: 'Top', finish: 'Finish' };

/** True when the move's rep begins at the bottom (starts: 'bottom'). */
const low = (move) => move.starts === 'bottom';
/** The card at the other end of the rep from Start: Bottom, or Top for starts: 'bottom'. */
export const farCard = (move) => (low(move) ? 'top' : 'bottom');
/** The card coming back to Start: Up, or Down for starts: 'bottom'. */
export const backCard = (move) => (low(move) ? 'down' : 'up');
/** The three cards of the rep itself. */
export const repCards = (move) => ['start', farCard(move), backCard(move)];
/** The Set up step frames of a move (2 or more), or null for a one-picture Set up. */
const framesOf = (move) => (move.cards.setup?.frames?.length >= 2 ? move.cards.setup.frames : null);
/** The Set up card ids, in order: ['setup'], or 'setup-1', 'setup-2', ... then 'setup' (the last step). */
export function setupCards(move) {
  const f = framesOf(move);
  return f ? [...f.slice(1).map((_, i) => `setup-${i + 1}`), 'setup'] : ['setup'];
}
/** Is this card id a Set up card ('setup' or a step 'setup-N')? */
export const isSetup = (id) => typeof id === 'string' && /^setup(-\d+)?$/.test(id);
/** A Set up step's frame index (0-based) for an id, or null (no steps, or not a Set up card). */
export function stepIndex(move, id) {
  const f = framesOf(move);
  if (!f || !isSetup(id)) return null;
  return id === 'setup' ? f.length - 1 : Number(id.slice(6)) - 1;
}
/**
 * The card a card id draws: move.cards[id], or for a Set up step its frame
 * as a card (a frame is a card: pose, say, view, arrows, and optionally
 * cues, extra, behind, ghost, and its own hold / kit); the last step also
 * keeps the Set up card's own marks where its frame sets none.
 */
export function cardOf(move, id) {
  const i = stepIndex(move, id);
  if (i === null) return move.cards[id];
  const f = framesOf(move)[i];
  if (id !== 'setup') return f;
  const { frames, title: _, ...own } = move.cards.setup;
  return { ...own, ...f };
}
/** A move's cards, left to right: its Set up step(s), Start, the far end, the way back, a Finish card (the safe way out after the last rep) when drawn, Don't. */
export function cardsOf(move) {
  return [...setupCards(move), 'start', farCard(move), backCard(move), ...(move.cards.finish ? ['finish'] : []), 'mistake'];
}
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** The word for the way down / the way up (a card's verb, else down / up). */
export function verbs(move) {
  const c = move.cards;
  return low(move)
    ? { up: c.top?.verb ?? 'up', down: c.down?.verb ?? 'down' }
    : { up: c.up?.verb ?? 'up', down: c.start?.verb ?? 'down' };
}
/** "Down 2 s, up 1 s" in the rep's order, with the move's verbs. */
export function tempoLine(move) {
  const v = verbs(move);
  const parts = low(move) ? [[v.up, move.tempo.up], [v.down, move.tempo.down]] : [[v.down, move.tempo.down], [v.up, move.tempo.up]];
  return cap1(parts.map(([w, n]) => `${w} ${n} s`).join(', '));
}
/** What today's list says its two thumbnails are. */
export const thumbLabel = (move) => `1 ${title(move, 'start')}, 2 ${title(move, farCard(move))}`;
export const PIC = 200;
export const CAP_LINES = 5;
const LINE = 13;
const CAP_SIZE = 11;
/** Height of a gear card (gear.ts): the picture plus a caption band of CAP_LINES lines. */
export const FULL_H = PIC + CAP_LINES * LINE + 10;

/** The load rule, the same words on the cards, the sheet and once on the page. */
export const LOAD_RULE = 'stop 2-3 reps before your form breaks; if you must lean, twist or shrug to finish, go down one step.';
/** Rough glyph width of bold text, per unit of font size (for wrapping and label boxes). */
export const EM = 0.6;
/** Caption characters a line (wrapping is a little cautious: fonts differ). */
export const CAP_CHARS = Math.floor((PIC - 12) / (CAP_SIZE * 0.62));

/** Word-wrap text to at most max characters a line. */
export function wrap(text, max) {
  const out = [];
  let line = '';
  const words = String(text).replace(/(\d) (s|lb)\b/g, '$1\u00a0$2').split(/[ \t\n]+/).filter(Boolean);
  for (const w of words) {
    if (line && (line + ' ' + w).length > max) { out.push(line); line = w; } else line = line ? `${line} ${w}` : w;
  }
  if (line) out.push(line);
  return out;
}

/** The card's title: the step's name, or on the Don't card the fault itself. */
export function title(move: import('./technique.ts').Move, id: string|number): string {
  if (id === 'mistake') return move.mistake.fault;
  const i = stepIndex(move, id);
  if (i !== null) return `${move.cards.setup.title ?? 'Set up'} ${i + 1}`; // "Set up 1", or the move's own word: "Get in 1"
  const card = move.cards[id] ?? {};
  if (card.title) return card.title;
  if (id === 'up' || id === 'down') return cap1(verbs(move)[id]);
  return TITLE[id];
}

/** The pose a card (or a rep frame t in 0..1) draws. */
export function poseOf(move, id) {
  if (typeof id === 'number') {
    const [a, b] = [move.cards.start, move.cards[farCard(move)]];
    return (a.view === 'front' ? tweenFront : tween)(a.pose, b.pose, id);
  }
  return cardOf(move, id).pose; // a Set up step: its frame's pose
}

/** The view a card (or a rep frame: Start's) draws: 'front' or the side view. */
export const viewOf = (move, id) => ((typeof id === 'number' ? move.cards.start : cardOf(move, id))?.view === 'front' ? 'front' : 'side');

type Side = ReturnType<typeof joints>;
type Front = ReturnType<typeof frontJoints>;
type Limb = Partial<Side['near'] & Front['near']>;
/** Where a body's joints are, seen from the side or from the front: one shoulder for both arms, or one for each. */
export type Joints = Partial<Omit<Side, 'near'|'far'> & Omit<Front, 'near'|'far'>> & { view?: string, near: Limb, far: Limb };
/** Joint positions for a card or rep frame, in the card's view (before any scale). */
export function jointsOf(move, id): Joints {
  const pose = poseOf(move, id);
  return viewOf(move, id) === 'front' ? frontJoints(pose) : joints(pose);
}

/** A figure point (pose units) where the card draws it: the move's scale about the floor's middle. */
export function toCard(move, pt) {
  const k = move.scale ?? 1;
  return k === 1 ? pt : [PIC / 2 + (pt[0] - PIC / 2) * k, FLOOR + (pt[1] - FLOOR) * k];
}

/** Primitives drawn in pose units, scaled for the card (text keeps its size). */
export function scaled(move, prims) {
  const k = move.scale ?? 1;
  return k === 1 ? prims : xform(prims, (pt) => toCard(move, pt), k);
}

/** Primitives moved by T (a point map) that shrinks by k (text keeps its size unless sizeToo). */
function xform(prims, T, k, { sizeToo = false }: { sizeToo?: boolean } = {}) {
  return prims.map((p) => {
    const q = { ...p };
    if (p.a) { q.a = T(p.a); q.b = T(p.b); }
    if (p.pts) q.pts = p.pts.map(T);
    if (p.at) q.at = T(p.at);
    if (p.k !== 'text') {
      if (p.w != null) q.w = p.w * k;
      if (p.r != null) q.r = p.r * k;
      if (p.sw != null) q.sw = p.sw * k;
    } else if (sizeToo) q.size = p.size * k;
    if (p.k === 'rect') { [q.x, q.y] = T([p.x, p.y]); q.w = p.w * k; q.h = p.h * k; }
    return q;
  });
}

/** Label box of a cue (multi-line with \n), kept inside the picture. */
export function cueBox(cue, size = 11) {
  const lines = cue.word.split('\n');
  const w = Math.max(...lines.map((l) => l.length)) * size * EM + 8;
  const h = lines.length * LINE + 3;
  const x = Math.min(Math.max(cue.at[0], 4), PIC - 4 - w);
  return { x, y: cue.at[1] - 11, w, h, lines };
}

/** A card's frame and floor line, H tall (the Don't card: amber edge). */
export function cardFrame(H, mist = false) {
  return [
    { k: 'rect', x: 1.5, y: 1.5, w: PIC - 3, h: H - 3, rx: 10, c: 'bg', stroke: mist ? 'amber' : 'rule', sw: mist ? 3 : 1 },
    { k: 'line', pts: [[6, FLOOR], [PIC - 6, FLOOR]], w: 1.5, c: 'rule' },
  ];
}

/**
 * A card as primitives. id: a card name or a rep frame 0..1.
 * mode: 'thumb' | 'demo' (above). sec: seconds
 * into the loop, so a look (look.ts) can show which way things are moving.
 * phase: where in the rep (0..1) it is at a second of the loop, when something else than the tempo leads it (the count).
 * clean: just the lift: no mark of how far to go. ringO: how much of the ring shows, 0 to 1, for one that comes and goes softly.
 * grip: before the set, a look's close-up of the hand and the stance from the front (none in the plain look).
 */
export function scene(move, id, { mode = 'thumb', sec = null, grip = false, ring = [], ringO = null, more = null, phase = null, clean = false }: { mode?: string; sec?: any; grip?: boolean; ring?: any; ringO?: any; more?: any; phase?: any; clean?: boolean } = {}) {
  const t = typeof id === 'number' ? id : null;
  const key = t !== null ? (t < 0.5 ? 'start' : farCard(move)) : id;
  const card = cardOf(move, key);
  const kk = isSetup(key) ? 'setup' : key; // a Set up step draws the move's set-up kit and hold
  const mist = key === 'mistake';
  const front = viewOf(move, id) === 'front';
  const j = jointsOf(move, id);
  const drawn = (card.hold ?? move.hold)(j, kk, { loop: t !== null }); // a Set up step may hold the load its own way
  const hold = worn() && !front ? worn().gear(drawn, j, gripOf(move.id)) : drawn;
  const told = { load: hold, ...gripOf(move.id), motion: sec === null || t === null ? null : { sec, at: (s) => jointsOf(move, phase ? phase(s) : repPhase(move.tempo, s, move.starts)) } };
  const f = front ? frontBody(j, told) : body(j, told);
  const frame = cardFrame(PIC, mist);
  const P = []; // drawn in pose units: scaled below
  if (card.ghost && t === null) {
    const gj = jointsOf(move, card.ghost);
    const g = gj.view === 'front' ? frontBody(gj, { tone: 'ghost', ...gripOf(move.id) }) : body(gj, { tone: 'ghost', ...gripOf(move.id) });
    const gh = move.hold(gj, card.ghost);
    P.push(...g.farArm, ...g.farLeg, ...g.trunk, ...g.nearLeg, ...ghost([...gh.near, ...(gh.over ?? [])].filter((p) => !p.lever)), ...g.nearArm);
  }
  if (card.behind && t === null) P.push(...card.behind(j));
  P.push(...(card.kit ?? move.kit)(j, kk));
  const hugged = hold.near.filter((p) => p[GEAR]?.cup); // held against the middle of the body: between the knees at the bottom of a goblet squat, so the near leg covers it
  P.push(...f.farArm, ...hold.far, ...f.farLeg, ...f.trunk, ...hugged, ...f.nearLeg);
  const works = !mist && !isSetup(key) && key !== 'finish'; // muscles work in the rep, not the set-up or the way out
  if (works && !front) for (const m of move.muscles) P.push(...muscle(j, m));
  const near = hold.near.filter((p) => !hugged.includes(p));
  // a dumbbell lying across the lifter (a press, palms to the feet): its near end is between you and the hand, so it covers the fist
  const across = worn() && !front && gripOf(move.id).grip === 'down' && near.some((p) => p[GEAR]?.kind === 'db' && (p[GEAR].yaw ?? 0) > 45);
  if (across) P.push(...f.nearArm, ...near);
  else P.push(...near, ...f.nearArm);
  P.push(...(hold.over ?? [])); // over: a weight nearer you than the fist round it (a raise seen from the front)
  if (works && front) for (const m of move.muscles) P.push(...frontMuscle(j, m)); // from the front both arms are near: on top
  if (mist) for (const part of move.mistake.parts) P.push(...(front ? frontFault : fault)(j, part)); // on top: the eye goes there first
  if (card.extra && t === null && mode !== 'demo') P.push(...card.extra(j));
  else if (card.extra && !isSetup(key)) P.push(...card.extra(j).filter((p) => p.c === 'lime')); // the loop keeps a card's marks, not its insets
  const depth = move.cards[farCard(move)].depthAt;
  if (depth && !clean && (key === farCard(move) || t !== null)) P.push(...(worn() ? worn().goal(depth, jointsOf(move, 'start'), jointsOf(move, farCard(move)), t ?? 1, j) : depthLine(depth.x0, depth.x1, depth.y)));
  if (typeof more === 'function') P.push(...more(j));
  const rings = ring.map((part) => ({ k: 'circle', at: toCard(move, part === 'handsFar' ? partPoint(j, 'hands', 'far') : front ? frontPart(j, part, 'near') : partPoint(j, part)), r: 13, c: 'none', stroke: 'cyan', sw: 3, ...(ringO !== null && { o: ringO }) }));
  const out = [...frame, ...scaled(move, worn() ? P.map(worn().mark) : P), ...rings];
  if (grip && worn()) out.push(...worn().before(move.id, gripOf(move.id), out.slice(frame.length)));
  return out;
}

// ---- as big as it gets -------------------------------------------------------

/** How far a primitive reaches: [x0, y0, x1, y1]. */
export function reach(p) {
  const r = p.k === 'circle' ? p.r + (p.sw ?? 0) / 2 : (p.w ?? 0) / 2;
  if (p.k === 'rect') return [p.x, p.y, p.x + p.w, p.y + p.h];
  const pts = p.pts ?? (p.a ? [p.a, p.b] : p.at ? [p.at] : []);
  return [Math.min(...pts.map((q) => q[0])) - r, Math.min(...pts.map((q) => q[1])) - r, Math.max(...pts.map((q) => q[0])) + r, Math.max(...pts.map((q) => q[1])) + r];
}
const crops = new Map();
/**
 * The part of the picture a lift uses, as a viewBox: everything in all these pictures, and the floor under it. The same for
 * each of them, so nothing jumps between two. @param key what to remember it by @param shots id and scene options
 */
export function cropBox(move: Loose, key: string, shots: [number|string, Loose][]) {
  const k = `${move.id}|${key}`;
  if (!crops.has(k)) {
    const all = shots.flatMap(([id, o]) => scene(move, id, o).slice(2)).filter((p) => p.k !== 'text').map(reach); // less the frame and the floor line
    const x0 = Math.min(...all.map((b) => b[0])) - 6;
    const x1 = Math.max(...all.map((b) => b[2])) + 6;
    const y0 = Math.min(...all.map((b) => b[1])) - 4;
    crops.set(k, [x0, y0, x1 - x0, FLOOR + 15 - y0].map((n) => Math.round(n)).join(' '));
  }
  return crops.get(k);
}
/** The moving figure's: the rep from end to end. */
export const repBox = (move) => cropBox(move, 'rep', [0, 0.25, 0.5, 0.75, 1].map((t) => [t, { mode: 'demo' }]));

// ---- SVG --------------------------------------------------------------------

const r1 = (n) => Math.round(n * 10) / 10;
const col = (role) => (role === 'none' ? 'none' : `var(${PALETTE[role][0]},${PALETTE[role][1]})`);
const pts = (list) => list.map((p) => `${r1(p[0])},${r1(p[1])}`).join(' ');
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** One primitive as SVG markup. */
export function toSvg(p) {
  // o: see-through; under: the edge painted beneath the fill, so one shape does for both (looks use these)
  const st = `${p.stroke ? ` stroke="${col(p.stroke)}" stroke-width="${r1(p.sw)}"` : ''}${p.under ? ' paint-order="stroke"' : ''}${p.o == null ? '' : ` opacity="${Math.round(p.o * 100) / 100}"`}`;
  const dash = p.dash ? ` stroke-dasharray="${p.dash.join(' ')}"` : '';
  switch (p.k) {
    case 'image': return `<image href="${esc(p.href)}" x="${r1(p.x)}" y="${r1(p.y)}" width="${r1(p.w)}" height="${r1(p.h)}"/>`;
    case 'cap': return `<line x1="${r1(p.a[0])}" y1="${r1(p.a[1])}" x2="${r1(p.b[0])}" y2="${r1(p.b[1])}" stroke="${col(p.c)}" stroke-width="${p.w}" stroke-linecap="round"/>`;
    case 'line': return `<polyline points="${pts(p.pts)}" fill="none" stroke="${col(p.c)}" stroke-width="${p.w}" stroke-linecap="${p.dash ? 'butt' : 'round'}" stroke-linejoin="round"${dash}${st}/>`;
    case 'poly': if (p.disc) return `<circle cx="${r1((p.pts[0][0] + p.pts[2][0]) / 2)}" cy="${r1((p.pts[0][1] + p.pts[2][1]) / 2)}" r="${p.disc}" fill="${col(p.c)}"${st}/>`;
      return `<polygon points="${pts(p.pts)}" fill="${col(p.c)}"${st} stroke-linejoin="round"/>`;
    case 'circle': return `<circle cx="${r1(p.at[0])}" cy="${r1(p.at[1])}" r="${p.r}" fill="${col(p.c)}"${st}/>`;
    case 'rect': return `<rect x="${r1(p.x)}" y="${r1(p.y)}" width="${r1(p.w)}" height="${r1(p.h)}" rx="${p.rx ?? 0}" fill="${col(p.c)}"${st}/>`;
    case 'text': {
      const lead = p.lead ? `<tspan fill="${col(p.lc)}" font-weight="800">${esc(p.lead)}</tspan>` : '';
      return `<text x="${r1(p.at[0])}" y="${r1(p.at[1])}" fill="${col(p.c)}" font-size="${p.size}" font-weight="${p.weight ?? 700}" text-anchor="${p.anchor === 'end' ? 'end' : p.anchor === 'middle' ? 'middle' : 'start'}">${lead}${esc(p.s)}</text>`;
    }
    default: throw new Error(`unknown primitive ${p.k}`);
  }
}

/** The frames of the lift now on the set screen, already drawn: a set is one rep over and over, and drawing it is the page's heaviest work. */
const reel = { of: null, look: null, frames: new Map() };
/** How far back a look's stroke and headband follow the movement, in seconds (ink-cloth.ts). */
const TRAILS = [0.13, 0.26, 0.5];

/** A moving frame, kept for the rest of the set: the same place in the rep, reached the same way, is the same picture. */
function movingFrame(move, id, opts) {
  const of = [move.id, opts.grip ? 1 : 0, opts.box ?? ''].join('|');
  if (reel.of !== of || reel.look !== worn()) Object.assign(reel, { of, look: worn(), frames: new Map() });
  const phase = opts.phase || ((s) => repPhase(move.tempo, s, move.starts));
  const at = Math.round(id * 90) / 90; // a two-second way at 45 pictures a second
  const key = [at, ...TRAILS.map((d) => Math.round(phase(opts.sec - d) * 30)), opts.ring ?? '', opts.ringO ?? '', opts.clean ?? ''].join('|');
  if (!reel.frames.has(key)) reel.frames.set(key, drawSvg(move, at, opts));
  return reel.frames.get(key);
}

/** A picture as an SVG element string. */
export function cardSvg(move, id, opts: Loose = {}) {
  const moving = opts.mode === 'demo' && opts.sec != null && typeof id === 'number' && !opts.more;
  return moving ? movingFrame(move, id, opts) : drawSvg(move, id, opts);
}

function drawSvg(move, id, opts) {
  const label = typeof id === 'number' ? `${move.name}, one rep, moving` : `${move.name}: ${title(move, id)}`;
  return `<svg class="st-fig" data-drawn="1" viewBox="${opts.box ?? `0 0 ${PIC} ${PIC}`}" role="img" aria-label="${esc(label)}" font-family="Manrope, ui-sans-serif, system-ui, sans-serif">${scene(move, id, opts).map(toSvg).join('')}</svg>`;
}

/**
 * Rep progress over time: down for tempo.down seconds, a short hold, up for
 * tempo.up, a short hold at the top. Returns 0 (start) .. 1 (the far end:
 * the bottom). starts 'bottom' (a move's starts) runs it the other way:
 * up first over tempo.up to the top (1), then down over tempo.down.
 */
export function repPhase(tempo, seconds, starts = 'top', hold = 0.5) {
  const [a, b] = starts === 'bottom' ? [tempo.up, tempo.down] : [tempo.down, tempo.up];
  const total = a + b + hold * 2;
  const s = ((seconds % total) + total) % total;
  const ease = (x) => 0.5 - Math.cos(Math.PI * x) / 2;
  if (s < a) return ease(s / a);
  if (s < a + hold) return 1;
  if (s < a + hold + b) return 1 - ease((s - a - hold) / b);
  return 0;
}

