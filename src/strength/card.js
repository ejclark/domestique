/**
 * Technique cards: one lift's move file (moves/<id>.js) laid out as a row
 * of numbered picture cards, in this order, left to right:
 *   0 Set up, 1 Start, 2 Bottom, 3 Up, then the Don't card last;
 *   with starts: 'bottom' (rows, curls, raises: the rep begins low)
 *   0 Set up, 1 Start (the low pose), 2 Top, 3 Down, then Don't.
 * Views: a card with view: 'front' draws the figure from the front
 * (figure-views.js); inset: { above: 45, wrong: 90, at } adds a small
 * view from above (elbow angle) on the full card; a move's scale (e.g.
 * 0.8) shrinks the figure, its kit and marks toward the floor's middle so
 * a standing overhead press fits under the title (cue boxes and all text
 * keep their place and size; cue leaders follow the body).
 * A Set up may be steps (cards.setup.frames: [{ pose, say, arrows? },
 * ...]): each step is its own full-size card, "Set up 1", "Set up 2", ...,
 * left to right; earlier steps get ids 'setup-1', 'setup-2', ..., and the
 * last keeps the id 'setup'. The FIRST step card carries the move's set-up
 * words (bench notches, shake-test, out of the cradles), then its own
 * step words if they fit, and the start line (weight, reps, plates); every
 * later step shows only its own words. Blind riders read set-up words on
 * the last step (already lying back, pressing) as backwards, and would not
 * call a lift safe while the way in was two half-size insets.
 * A move may add a 4 Finish card (the safe way out after the last rep,
 * captioned with its finish words) before the Don't card.
 * A card's verb / title words replace Up, Down or Top (a face pull reads
 * "Pull", "Arms out"), so every card says what the lifter does.
 * Each card is a 200 x 200 picture (title bar, figure, cues, arrows) over a
 * caption band with its words (how to get set, how deep, how to come up,
 * the fix). Pure: a card is a list of primitives (figure.js), turned into
 * SVG here and into PNG by tools/strength/frames.mjs.
 *
 * Modes: 'full' (the technique sheet: cues and caption), 'thumb' (today's
 * list: picture only, bigger arrow words), 'demo' (the set screen: figure,
 * depth line and arrow, no title; a card's lime muscle marks from its
 * extra stay, its insets and notes don't). A number 0..1 instead of a card id is a
 * frame of the rep, start (0) to bottom (1), for the looping demo.
 * 'still' (teach.js): a card's figure, its line and its arrow, no words;
 * ring: body parts to circle, on a still or on a frame of the rep.
 */
import { GEAR } from './rig.js';
import { FLOOR, PALETTE, PARTS, joints, body, muscle, fault, arrow, depthLine, partPoint, ghost, worn } from './figure.js';
import { placeWords, roomFor } from './arrow-words.js';
import { gripOf } from './grips.js';
import { loadOf, LATELY } from './load.js';
import { ON_ARM, sideHas } from './ink-muscle.js';
import { deep, follows, helpers, rest } from './muscle-hue.js';
import { guideLines } from './guides.js';
import { isTurned, turnedView } from './angled.js';
import './look.js'; // which look the figure wears
import { tween, tweenFront } from './tween.js';
import { frontJoints, frontBody, frontMuscle, frontFault, frontPart, fromAbove } from './figure-views.js';

/** The default order (the rep starts at the top: squats, presses, hinges). */
export const CARDS = ['setup', 'start', 'bottom', 'up', 'mistake'];
export const BADGE = { setup: '0', start: '1', bottom: '2', up: '3', top: '2', down: '3', finish: '4', mistake: '✕' };
const TITLE = { setup: 'Set up', start: 'Start', bottom: 'Bottom', top: 'Top', finish: 'Finish' };

/** True when the move's rep begins at the bottom (starts: 'bottom'). */
const low = (move) => move.starts === 'bottom';
/** The card at the other end of the rep from Start: Bottom, or Top for starts: 'bottom'. */
export const farCard = (move) => (low(move) ? 'top' : 'bottom');
/** The card coming back to Start: Up, or Down for starts: 'bottom'. */
export const backCard = (move) => (low(move) ? 'down' : 'up');
/** The cards that play the rep when tapped. */
export const repCards = (move) => ['start', farCard(move), backCard(move)];
/** The Set up step frames of a move (2 or more), or null for a one-picture Set up. */
const framesOf = (move) => (move.cards.setup?.frames?.length >= 2 ? move.cards.setup.frames : null);
/** The Set up card ids, in order: ['setup'], or 'setup-1', 'setup-2', ... then 'setup' (the last step). */
export function setupCards(move) {
  const f = framesOf(move);
  return f ? [...f.slice(1).map((_, i) => `setup-${i + 1}`), 'setup'] : ['setup'];
}
/** The card that carries the move's set-up words and the start line: the first Set up card ('setup-1', or 'setup' with no steps). */
export const firstSetup = (move) => setupCards(move)[0];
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
/** Seconds of the rep's first half (start -> far end) and second half. */
export const firstHalf = (move) => (low(move) ? move.tempo.up : move.tempo.down);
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
/** A card's badge: 0..3 in order (every Set up step is 0), ✕ for the Don't card. */
export const badge = (move, id) => (isSetup(id) ? BADGE.setup : BADGE[id]);
/** The sheet's card list in words: "0 Set up", "1 Start", ... */
export const sheetCards = (move) => cardsOf(move).map((c) => `${badge(move, c)} ${title(move, c)}`);
/** What today's list says its two thumbnails are. */
export const thumbLabel = (move) => `1 ${title(move, 'start')}, 2 ${title(move, farCard(move))}`;
export const PIC = 200;
export const CAP_LINES = 5;
const LINE = 13;
const CAP_SIZE = 11;
/** Height of a full card: the picture plus a caption band of CAP_LINES lines. */
export const FULL_H = PIC + CAP_LINES * LINE + 10;

/**
 * No spotter at home: a move's bail flag ('press' | 'skull' | 'overhead' |
 * 'hinge') draws the way out of a stuck rep on its far card (Bottom, or
 * Top) and the load rule on its Don't card, under their own words; every
 * card of that move gets SAFE_LINES more caption lines so the row stays even.
 */
export const BAIL = {
  press: 'lower them to your chest, hold them tight, knees up, rock up to sitting.',
  skull: 'push your elbows forward and lower the bar to your chest, like a close-grip press.',
  overhead: 'lower to your shoulders, then your thighs.',
  hinge: 'bend your knees and set the weight down; never round your back to finish.',
};
/** The load rule, the same words on the cards, the sheet and once on the page. */
export const LOAD_RULE = 'stop 2-3 reps before your form breaks; if you must lean, twist or shrug to finish, go down one step.';
export const SAFE_LINES = 3;
/** Caption lines a move's cards hold (more with a bail flag). */
export const capLines = (move) => CAP_LINES + (move.bail || move.tooHeavy ? SAFE_LINES : 0);
/** A move's full card height. */
export const fullH = (move) => PIC + capLines(move) * LINE + 10;
/** The safety words under a card's caption ("Stuck? ...", "Too heavy? ..."), or ''. */
export function safety(move, id) {
  if (!move.bail && !move.tooHeavy) return '';
  if (move.bail && id === farCard(move)) return `Stuck? ${BAIL[move.bail]}`;
  if (id === 'mistake') return `Too heavy? ${move.tooHeavy ?? LOAD_RULE}`;
  return '';
}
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
export function title(move, id) {
  if (id === 'mistake') return move.mistake.fault;
  const i = stepIndex(move, id);
  if (i !== null) return `${move.cards.setup.title ?? 'Set up'} ${i + 1}`; // "Set up 1", or the move's own word: "Get in 1"
  const card = move.cards[id] ?? {};
  if (card.title) return card.title;
  if (id === 'up' || id === 'down') return cap1(verbs(move)[id]);
  return TITLE[id];
}

/** A step's words as a sentence ("Sit, dumbbells on thighs."). */
const sentence = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);
const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** The first Set up step's own words, as a sentence, unless the move's set-up words already say them; else ''. */
export function firstSay(move, id) {
  if (id !== firstSetup(move) || stepIndex(move, id) === null) return '';
  const say = cardOf(move, id).say;
  return plain(move.setup).includes(plain(say)) ? '' : sentence(say);
}

/** The words under a card's picture (the first Set up card: the move's setup; a later step: its own say). */
export function caption(move, id) {
  if (isSetup(id)) return id === firstSetup(move) ? move.setup : sentence(cardOf(move, id).say);
  switch (id) {
    case 'start': return move.cards.start.say;
    case 'bottom': return `How deep: ${move.depth}.`;
    case 'up': case 'top': return `${cap1(verbs(move).up)} in ${move.tempo.up} s: ${move.up}`;
    case 'down': return `${cap1(verbs(move).down)} in ${move.tempo.down} s: ${move.down}`;
    case 'finish': return move.finish;
    case 'mistake': return `Fix: ${move.mistake.fix}.`;
    default: throw new Error(`unknown card ${id}`);
  }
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

/** Is the lifter on their back on this card (an inset says "lying down")? inset.lying, else a side pose leaning 80°+ that faces -x (the bench and floor poses; a push-up faces +x). */
export function lyingOf(move, id) {
  const card = cardOf(move, id);
  if (card.inset?.lying != null) return card.inset.lying;
  const pose = poseOf(move, id);
  return viewOf(move, id) === 'side' && (pose.face ?? 1) === -1 && Math.abs(pose.lean ?? 0) >= 80;
}

/** Joint positions for a card or rep frame, in the card's view (before any scale). */
export function jointsOf(move, id) {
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
function xform(prims, T, k, { sizeToo = false } = {}) {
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

/** A cue: words in a box and a leader line to the body part they are about. */
function cueShapes(move, j, cue) {
  const target = toCard(move, (j.view === 'front' ? frontPart : partPoint)(j, cue.part, cue.side ?? 'near'));
  const box = cueBox(cue);
  const edge = [Math.min(Math.max(target[0], box.x), box.x + box.w), Math.min(Math.max(target[1], box.y), box.y + box.h)];
  return [
    { k: 'line', pts: [edge, target], w: 1.8, c: 'text' },
    { k: 'circle', at: target, r: 3.4, c: 'text', stroke: 'bg', sw: 1.2 },
    { k: 'rect', x: box.x, y: box.y, w: box.w, h: box.h, rx: 4, c: 'bg', stroke: 'rule', sw: 1 },
    ...box.lines.map((s, i) => ({ k: 'text', at: [box.x + 4, cue.at[1] + 1.5 + i * LINE], s, size: 11, c: 'text', anchor: 'start', weight: 800 })),
  ];
}

/** Title bar: a numbered badge and the step name (wrapped on the Don't card). */
function titleBar(move, id) {
  const mist = id === 'mistake';
  const lines = mist ? wrap(title(move, id), 20) : [title(move, id)];
  return [
    { k: 'circle', at: [17, 17], r: 11, c: mist ? 'amber' : 'cyan' },
    { k: 'text', at: [17, 21.5], s: badge(move, id), size: 13, c: 'ink', anchor: 'middle', weight: 800 },
    ...lines.map((s, i) => ({ k: 'text', at: [34, 22 + i * 15], s, size: 14, c: mist ? 'amber' : 'text', anchor: 'start', weight: 800 })),
  ];
}

/** The caption band: a colored lead ("How deep:"), then the words, wrapped. */
function captionBand(move, id, extras = []) {
  const text = caption(move, id);
  const lines = wrap(text, CAP_CHARS);
  const cap = lines.length;
  // The first Set up step: after the move's set-up words, the step's own words
  // ("Sit on the end, dumbbells on your thighs."), in cyan, if they fit
  // beside the reps and plates.
  const say = firstSay(move, id) ? wrap(firstSay(move, id), CAP_CHARS) : [];
  const fits = say.length && cap + say.length + extras.length <= capLines(move) - (safety(move, id) ? SAFE_LINES : 0);
  if (fits) lines.push(...say);
  const said = fits ? say.length : 0;
  // The reps and an EZ-bar start's plates ("Reps: 3 × 8-12", "Plates: 20 lb bar
  // + 10+5 each side") get their own caption lines on that card, so the
  // start line under the floor stays big.
  const own = new Map();
  for (const [lead, val] of extras) { own.set(lines.length, lead); lines.push(`${lead} ${val}`); }
  const colon = text.indexOf(':');
  const lead = colon > 0 && colon < 16 ? text.slice(0, colon + 1) : '';
  const c = id === 'mistake' ? 'amber' : 'cyan';
  const P = [{ k: 'line', pts: [[6, PIC + 1], [PIC - 6, PIC + 1]], w: 1, c: 'rule' }];
  lines.forEach((s, n) => {
    const y = PIC + 15 + n * LINE;
    if (n >= cap && n < cap + said) { P.push({ k: 'text', at: [6, y], s, size: CAP_SIZE, c: 'cyan', anchor: 'start', weight: 800 }); return; }
    const mine = own.get(n);
    const hasLead = n === 0 && lead && s.replace(/\u00a0/g, ' ').startsWith(lead);
    if (mine) { P.push({ k: 'text', at: [6, y], s: s.slice(mine.length), lead: mine, lc: c, size: CAP_SIZE, c: 'text', anchor: 'start', weight: 700 }); return; }
    P.push({ k: 'text', at: [6, y], s: hasLead ? s.slice(lead.length) : s, ...(hasLead ? { lead, lc: c } : {}), size: CAP_SIZE, c: 'text', anchor: 'start', weight: 700 });
  });
  const safe = safety(move, id);
  if (safe) {
    const q = safe.indexOf('?') + 1; // the lead, in the card's color: "Stuck?" (cyan, the plan) / "Too heavy?" (amber)
    wrap(safe, CAP_CHARS).forEach((s, i) => {
      const y = PIC + 15 + (lines.length + i) * LINE + 4;
      P.push({ k: 'text', at: [6, y], s: i === 0 ? s.slice(q) : s, ...(i === 0 ? { lead: safe.slice(0, q), lc: c } : {}), size: CAP_SIZE, c: 'text', anchor: 'start', weight: 700 });
    });
  }
  return P;
}

/**
 * The lifter's starting weight under the floor ("Start: 25 lb each hand",
 * from the plan: words.js startText), so the picture and the plan agree.
 */
/**
 * "Start: 50 lb total · 3 × 8-12 (20 lb bar + 10+5 each side)" -> its total,
 * reps and plates, or null when there is nothing to split off.
 */
export function splitStart(text) {
  const m = /^(Start: .+?)(?: · ([^(]+?))?(?: \((.+)\))?$/.exec(text);
  if (!m || (!m[2] && !m[3])) return null;
  return { total: m[1], ...(m[2] ? { reps: m[2] } : {}), ...(m[3] ? { plates: m[3] } : {}) };
}

export function startLine(text) {
  const lead = text.startsWith('Start:') ? 'Start:' : '';
  // Shrinks a long line ("Start: 85 lb total (bar + 25, 5, 2.5 a side)") so it stays inside the card.
  const size = Math.min(11, Math.floor((PIC - 16) / (text.length * 0.6)));
  return { k: 'text', at: [8, PIC - 5], s: text.slice(lead.length), ...(lead ? { lead, lc: 'cyan' } : {}), size, c: 'text', anchor: 'start', weight: 800 };
}

/** A card's frame and floor line, H tall (the Don't card: amber edge). */
export function cardFrame(H, mist = false) {
  return [
    { k: 'rect', x: 1.5, y: 1.5, w: PIC - 3, h: H - 3, rx: 10, c: 'bg', stroke: mist ? 'amber' : 'rule', sw: mist ? 3 : 1 },
    { k: 'line', pts: [[6, FLOOR], [PIC - 6, FLOOR]], w: 1.5, c: 'rule' },
  ];
}

/** An arrow's words at a small picture's bigger type, where there is room for them (arrow-words.js). */
function arrowWords({ lines, at, end, shaft }, drawn) {
  const [size, lead] = [15, 16];
  const [w, h] = roomFor(lines, size, lead);
  const [x, y] = placeWords([at[0] - (end ? w : 0), at[1] - size * 0.75, w, h], shaft, drawn);
  return lines.map((s, i) => ({ k: 'text', at: [x, y + size * 0.75 + i * lead], s, size, c: 'cyan', anchor: 'start', weight: 800 }));
}

/**
 * A card as primitives. id: a card name or a rep frame 0..1.
 * mode: 'full' | 'thumb' | 'demo'. start: the lifter's starting weight in
 * words, drawn under the floor on the Set up card and the demo. sec: seconds
 * into the loop, so a look (look.js) can show which way things are moving.
 * phase: where in the rep (0..1) it is at a second of the loop, when something else than the tempo leads it (the count).
 * clean: just the lift: no mark of how far to go. ringO: how much of the ring shows, 0 to 1, for one that comes and goes softly.
 * grip: before the set, a look's close-up of the hand and the stance from the front (none in the plain look).
 */
export function scene(move, id, { mode = 'full', start = null, sec = null, grip = false, ring = [], ringO = null, more = null, phase = null, clean = false, guide = null, guideO = 1 } = {}) {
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
  const H = mode === 'full' && t === null ? fullH(move) : PIC;
  const frame = cardFrame(H, mist);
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
  const helping = works && worn() ? helpers(move.id).filter((m) => !move.muscles.includes(m)) : []; // fainter, under the ones the lift is for
  if (works && !front) for (const m of [...helping.filter(sideHas), ...move.muscles]) P.push(...muscle(j, m));
  const [onArm, near] = [(p) => ON_ARM.has(p.works), hold.near.filter((p) => !hugged.includes(p))];
  const under = P.filter(onArm); // a muscle of the near arm goes over it, whole
  if (under.length) P.splice(0, P.length, ...P.filter((p) => !onArm(p)));
  // a dumbbell lying across the lifter (a press, palms to the feet): its near end is between you and the hand, so it covers the fist
  const across = worn() && !front && gripOf(move.id).grip === 'down' && near.some((p) => p[GEAR]?.kind === 'db' && (p[GEAR].yaw ?? 0) > 45);
  if (across) P.push(...f.nearArm, ...near.filter((p) => !onArm(p)));
  else P.push(...near.filter((p) => !onArm(p)), ...f.nearArm);
  P.push(...under, ...near.filter(onArm), ...(hold.over ?? [])); // over: a weight nearer you than the fist round it (a raise seen from the front)
  if (works && front) for (const m of [...helping, ...move.muscles]) P.push(...frontMuscle(j, m)); // from the front both arms are near: on top
  if (mist) for (const part of move.mistake.parts) P.push(...(front ? frontFault : fault)(j, part)); // on top: the eye goes there first
  if (card.extra && t === null && mode !== 'demo' && (mode !== 'still' || isSetup(key))) P.push(...card.extra(j));
  else if (card.extra && !isSetup(key)) P.push(...card.extra(j).filter((p) => p.c === 'lime' || p.works)); // the loop keeps a card's muscle marks, not its insets
  const depth = move.cards[farCard(move)].depthAt;
  if (depth && guide === null && !clean && (key === farCard(move) || t !== null)) P.push(...(worn() ? worn().goal(depth, jointsOf(move, 'start'), jointsOf(move, farCard(move)), t ?? 1, j) : depthLine(depth.x0, depth.x1, depth.y)));
  if (guide !== null) P.push(...guideLines(move, j, guide, guideO)); // one line or angle to hold, only when a lesson asks
  if (typeof more === 'function') P.push(...more(j));
  const big = mode !== 'full';
  const words = []; // arrow words: placed with the figure, kept at their size
  const loose = []; // on a small picture: words that find their own room, once all is drawn
  if (t === null && typeof more !== 'function') {
    for (const a of card.arrows ?? []) {
      const shaft = arrow(a.a, a.b, { bow: a.bow ?? 0 });
      P.push(...shaft);
      if (!a.label || mode === 'still') continue; // a step's arrow may carry no words; a still has its own
      const at = toCard(move, a.at);
      const lines = a.label.split('\n').filter(Boolean);
      if (big) loose.push({ lines, at, end: a.anchor === 'end', shaft: scaled(move, shaft) });
      else lines.forEach((line, i) => ((move.scale ?? 1) === 1 ? P : words).push({ k: 'text', at: [at[0], at[1] + i * LINE], s: line, size: 11, c: 'cyan', anchor: a.anchor ?? 'start', weight: 800 }));
    }
  }
  const rings = ring.map((part) => ({ k: 'circle', at: toCard(move, part === 'handsFar' ? partPoint(j, 'hands', 'far') : front ? frontPart(j, part, 'near') : partPoint(j, part)), r: 13, c: 'none', stroke: 'cyan', sw: 3, ...(ringO !== null && { o: ringO }) }));
  // each working muscle as bright as its load at this moment; a still shows it full
  const before = told.motion && told.motion.at(sec - LATELY);
  const full = (o) => (o < 1 || t !== null ? { o } : {});
  const shine = (p) => (p.works && p.c === 'work' ? { ...p, ...full(deep(t === null ? 1 : loadOf(move, follows(move.id, p.works), j, before), move.id, p.works)) } : p.works && p.c === 'idle' ? { ...p, ...rest(move.id, p.works) } : p);
  const out = [...frame, ...scaled(move, worn() ? P.map(worn().mark).map(shine) : P), ...rings, ...words];
  for (const l of loose) out.push(...arrowWords(l, out.slice(frame.length)));
  if (grip && worn()) out.push(...worn().before(move.id, gripOf(move.id), out.slice(frame.length)));
  if (card.inset && mode === 'full' && t === null) {
    const i = card.inset;
    out.push(...fromAbove(i.at[0], i.at[1], i.above, { wrong: i.wrong ?? null, fault: mist, label: i.label ?? null, lying: lyingOf(move, key) }));
  }
  if (mode === 'full' && t === null) for (const cue of card.cues ?? []) out.push(...cueShapes(move, j, cue));
  if (mode !== 'demo' && mode !== 'still' && t === null) out.push(...titleBar(move, key));
  // A long start ("Start: 50 lb total (20 lb bar + 10+5 each side)") splits on the
  // first Set up card: the total under the floor, the plates as a caption line, if it fits.
  const first = key === firstSetup(move); // the first Set up card owns the start line
  const split = start && first && mode === 'full' && t === null ? splitStart(start) : null;
  const extras = split ? [...(split.reps ? [['Reps:', split.reps]] : []), ...(split.plates ? [['Plates:', split.plates]] : [])] : [];
  const free = capLines(move) - (safety(move, key) ? SAFE_LINES : 0) - wrap(caption(move, key), CAP_CHARS).length;
  const room = extras.length > 0 && extras.length <= free;
  if (mode === 'full' && t === null) out.push(...captionBand(move, key, room ? extras : []));
  // The set screen's demo shows the weight only (the set screen states the reps).
  const shown = room || (mode === 'demo' && splitStart(start ?? '')) ? splitStart(start).total : start;
  if (start && ((first && mode === 'full' && t === null) || mode === 'demo')) out.push(startLine(shown));
  return out.filter((p) => p.k !== 'text' || p.s || p.lead);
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
 * each of them, so nothing jumps between two. @param {object} move @param {string} key what to remember it by @param {[number|string, object][]} shots id and scene options
 */
export function cropBox(move, key, shots) {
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
/** Is the camera on its way round toward the feet, or there? A rep is seen from the side, where its depth shows; a lesson turns it for a look at the elbows (film.js). */
export const turns = (move, turn = 0) => !!worn() && isTurned(move) && turn > 0;
/** Over this much of the way round, the side view gives way to the turned one: the same joints, two drawings. */
const OVER = 0.12;
export const repBox = (move, turn = 0) => (turns(move, turn) ? `0 0 ${PIC} ${PIC}` : cropBox(move, 'rep', [0, 0.25, 0.5, 0.75, 1].map((t) => [t, { mode: 'demo' }])));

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

/** Shapes that make one body (ink-brush.js solid: each part edged, then each filled) as one element: the same picture, a quarter of the text. */
function packed(prims) {
  const out = [];
  const outline = ({ pts: P }) => { let [x, y] = P[0].map((v) => Math.round(v * 10)); let d = `M${x / 10} ${y / 10}l`; for (const q of P.slice(1)) { const [a, b] = q.map((v) => Math.round(v * 10)); if (a !== x || b !== y) d += `${(a - x) / 10} ${(b - y) / 10} `; [x, y] = [a, b]; } return `${d}z`; };
  for (let i = 0; i < prims.length;) {
    const p = prims[i];
    let n = 0;
    while (prims[i + n]?.k === 'poly' && prims[i + n].under && prims[i + n].c === p.c && prims[i + n].stroke === p.stroke && prims[i + n].sw === p.sw && prims[i + n].o == null) n++;
    const fills = prims.slice(i + n, i + 2 * n);
    if (n > 1 && fills.length === n && fills.every((f, k) => f.k === 'poly' && f.c === p.c && f.stroke === p.c && !f.under && f.pts[0][0] === prims[i + k].pts[0][0])) {
      out.push(`<path d="${prims.slice(i, i + n).map(outline).join('')}" fill="${col(p.c)}" stroke="${col(p.stroke)}" stroke-width="${r1(p.sw)}" stroke-linejoin="round" paint-order="stroke"/>`);
      i += 2 * n;
    } else { out.push(toSvg(p)); i++; }
  }
  return out;
}

/** The frames of the lift now on the set screen, already drawn: a set is one rep over and over, and drawing it is the page's heaviest work. */
const reel = { of: null, look: null, frames: new Map() };
/** How far back a look's stroke and headband follow the movement, in seconds (ink-cloth.js). */
const TRAILS = [0.13, 0.26, 0.5];

/** A moving frame, kept for the rest of the set: the same place in the rep, reached the same way, is the same picture. */
function movingFrame(move, id, opts) {
  const of = [move.id, opts.start ?? '', opts.grip ? 1 : 0, opts.box ?? ''].join('|');
  if (reel.of !== of || reel.look !== worn()) Object.assign(reel, { of, look: worn(), frames: new Map() });
  const phase = opts.phase || ((s) => repPhase(move.tempo, s, move.starts));
  const at = Math.round(id * 90) / 90; // a two-second way at 45 pictures a second
  const key = [at, ...TRAILS.map((d) => Math.round(phase(opts.sec - d) * 30)), opts.ring ?? '', opts.ringO ?? '', opts.clean ?? '', opts.guide ?? '', opts.guideO ?? '', opts.turn ?? ''].join('|');
  if (!reel.frames.has(key)) reel.frames.set(key, drawSvg(move, at, opts));
  return reel.frames.get(key);
}

/** A card as an SVG element string, with the card's words as its label. */
export function cardSvg(move, id, opts = {}) {
  const moving = opts.mode === 'demo' && opts.sec != null && typeof id === 'number' && !opts.more;
  return moving ? movingFrame(move, id, opts) : drawSvg(move, id, opts);
}

/** The view on its way round. For the first of it the side view still shows under it, so nothing swaps. */
function turned(move, id, opts) {
  const view = packed(turnedView(move, id, opts)).join('');
  const in01 = opts.turn / OVER;
  return in01 >= 1 ? view : `${scene(move, id, { ...opts, guide: null }).map(toSvg).join('')}<g opacity="${in01.toFixed(2)}">${view}</g>`;
}

function drawSvg(move, id, opts) {
  const mode = opts.mode ?? 'full';
  const H = mode === 'full' && typeof id !== 'number' ? fullH(move) : PIC;
  const label = typeof id === 'number' ? `${move.name}, one rep, moving` : describe(move, id);
  // a bail flag makes a move's cards taller: the sheet's CSS ratio (200 / 275) gives way to the card's own
  const ratio = H === PIC || H === FULL_H ? '' : ` style="aspect-ratio: ${PIC} / ${H}"`;
  return `<svg class="st-fig"${ratio} viewBox="${opts.box ?? `0 0 ${PIC} ${H}`}" role="img" aria-label="${esc(label)}" font-family="Manrope, ui-sans-serif, system-ui, sans-serif">${(mode === 'demo' && typeof id === 'number' && !opts.more && turns(move, opts.turn) ? turned(move, id, opts) : scene(move, id, opts).map(toSvg).join(''))}</svg>`;
}

/** A card in words (alt text): what the picture and its caption say. */
export function describe(move, id) {
  const card = cardOf(move, id);
  const cues = (card.cues ?? []).map((c) => c.word.replace(/\n/g, ' ')).join('. ');
  const arrows = (card.arrows ?? []).map((a) => (a.label ?? '').replace(/\n/g, ' ')).filter(Boolean).join(', ');
  const head = id === 'mistake' ? `Don't: ${move.mistake.fault.toLowerCase()}` : `${badge(move, id)}, ${title(move, id)}`;
  const say = firstSay(move, id); // the first step: the set-up words, then its own words (unless the set-up says them)
  const words = say ? [caption(move, id), say, cues, arrows] : [cues, arrows, caption(move, id)];
  return [head, ...words, safety(move, id)].filter(Boolean).join('. ').replace(/\.\./g, '.');
}

/** The sheet's words, in the cards' order (text second, under the pictures). */
export function steps(move) {
  const v = verbs(move);
  const up = { label: `${cap1(v.up)} in ${move.tempo.up} s`, text: move.up };
  // one line a Set up card, in the cards' order: the first leads with the move's set-up words, then its step's words; later steps: their own words
  const set = setupCards(move).map((id) => ({ label: stepIndex(move, id) === null ? 'Set up' : title(move, id), text: [caption(move, id), firstSay(move, id)].filter(Boolean).join(' ') }));
  const list = low(move)
    ? [...set, { label: 'Start', text: move.cards.start.say }, up,
      { label: 'How far', text: `${move.depth}.` }, { label: `${cap1(v.down)} in ${move.tempo.down} s`, text: move.down }]
    : [...set, { label: `${cap1(v.down)} in ${move.tempo.down} s`, text: move.cards.start.say },
      { label: 'How deep', text: `${move.depth}.` }, up];
  if (move.finish) list.push({ label: 'When the set is done', text: move.finish });
  if (move.perSide) list.push({ label: 'Each side', text: move.perSide });
  if (move.bail) list.push({ label: 'Stuck? (no spotter)', text: cap1(BAIL[move.bail]) }, { label: 'Too heavy?', text: cap1(move.tooHeavy ?? LOAD_RULE) });
  list.push({ label: `Don't: ${move.mistake.fault.toLowerCase()}`, text: `Fix: ${move.mistake.fix}.` });
  return list;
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

export { PARTS };
