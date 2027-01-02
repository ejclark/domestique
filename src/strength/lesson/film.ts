/**
 * A lesson as part of the one film of a rest (../film.ts, the same shape): into place from standing, the mistake, put right on
 * the spot, the rep finished the right way, then clean reps for as long as it is up. One line of words at a time, the same out loud.
 *
 *   lessonFilm(lesson, o) -> { ex, sec, at, step, svg, joints, box, without }   as filmOf gives it, and
 *     line(t)  { text, tone: 'wrong' | 'right' | 'why' } | null: the one line up at t. The cue stays up to the set
 *     says     [{ t, text }]: what is said when; live.ts holds the picture at t until the voice is free
 *     pose(t)  { from, to, u }: what the body does at t, each end a card's name or how far through the rep, for whoever draws it
 *
 * Nothing is drawn here. The wrong moment is the lift's own Don't card (moves/), blended to and from the rep the way a way in is
 * (getin.ts): no muscle lights up in it, and a cross marks where. No color lands on the body. Never a whole wrong rep.
 */
import type { Lesson } from './index.ts';
import { cardSvg, repBox, repPhase, jointsOf, poseOf, viewOf, toCard, toSvg, PIC } from '../card.ts';
import { partPoint, lerp2 } from '../figure.ts';
import { GEAR } from '../rig.ts';
import { filmOf, STAND_SEC, SLOW_SEC, LOOK_SEC, REPS_AFTER_SEC } from '../film.ts';
import { waySvg, wayFrame } from '../getin.ts';
import { moveFor } from '../technique.ts';
import { repSec } from '../count.ts';
import { speechMs } from '../../director.ts';

/** Our own numbers, seconds: into the mistake (never quicker), out of it on the spot, the least it is held wrong, a mark coming and going, and air after a line. */
const INTO_SEC = 1.4;
const FIX_SEC = 1.1;
const BEAT_SEC = 1.2;
/** The mistake is drawn this faint: the one mark readers took for "not this" from across a room. How far into it the words come, so they never sit over a good start. */
const FAINT = 0.55;
const WORDS_AT = 0.5;
const EASE_SEC = 0.35;
const AIR_SEC = 0.35;

const clamp = (x) => Math.min(Math.max(x, 0), 1);
const ease = (x) => 0.5 - Math.cos(Math.PI * clamp(x)) / 2;
const lerp = (a, b, u) => a + (b - a) * u;
const SAY = { wrong: (s) => `Not this: ${lower(s)}.`, right: (s) => `Like this: ${lower(s)}.`, why: (s) => s };
const lower = (s) => s[0].toLowerCase() + s.slice(1);
const linger = (text) => Math.max(LOOK_SEC, speechMs(text) / 1000 + AIR_SEC);

const points = (j) => [j.hip, j.shoulder, j.head, ...['near', 'far'].flatMap((s) => [j[s].knee, j[s].ankle, j[s].elbow, j[s].wrist])];
const places = new WeakMap();
/** Where in the rep the drawn mistake belongs, 0 to 1: the frame its body is nearest to. Null when it can't be played from the rep. */
export function wrongAt(move) {
  if (!places.has(move)) places.set(move, find(move));
  return places.get(move);
}
function find(move) {
  if (!move.cards.mistake?.pose || viewOf(move, 'mistake') === 'front' || viewOf(move, 'start') === 'front') return null;
  const wrong = points(jointsOf(move, 'mistake'));
  const off = (t) => points(jointsOf(move, t)).map((p, i) => Math.hypot(p[0] - wrong[i][0], p[1] - wrong[i][1]));
  const all = Array.from({ length: 21 }, (_, k) => k / 20).map((t) => ({ t, by: off(t) }));
  const best = all.reduce((a, b) => (sum(b.by) < sum(a.by) ? b : a));
  return Math.max(...best.by) >= SEEN ? best.t : null; // drawn the same from this side: nothing to see
}
const sum = (list) => list.reduce((a, b) => a + b, 0);
/** A mistake moves some joint at least this far, in the drawing's units, or nobody will see it. */
const SEEN = 4;

const wrongs = new WeakMap();
/** The lift as a way in from its start, through its mistake, to the same moment done right: what getin.ts can play. */
function withMistake(move) {
  if (!wrongs.has(move)) {
    const right = move.cards[wrongAt(move) < 0.5 ? 'start' : move.starts === 'bottom' ? 'top' : 'bottom'];
    // a leg machine's arm turns with the shins and is no one's to carry, so getin.ts leaves it out: it is drawn with the bench
    const kit = (j, key) => { const h = move.hold(j, key); return [...move.kit(j, key), ...[...h.far, ...h.near].filter((p) => !p[GEAR])]; };
    wrongs.set(move, { ...move, wayKit: kit, wayKeys: ['start', 'mistake', 'mended'], cards: { ...move.cards, mended: { ...(right.hold && { hold: right.hold }), ...(right.kit && { kit: right.kit }), pose: poseOf(move, wrongAt(move)) } } });
  }
  return wrongs.get(move);
}

/** The ring that says "look here", as on the rep's own film (card.ts). */
const RING = { r: 13, c: 'none', stroke: 'cyan', sw: 3 };
/** One mark over the picture. */
const marked = (svg, mark) => svg.replace('</svg>', `${toSvg({ ...mark, o: Math.round(mark.o * 100) / 100 })}</svg>`);
/** Where it goes wrong: a cross, in the body's own light (Eric, Dec 26: no color on him). An edge of the page's own colour parts it from the body. */
const CROSS = 6;
export const crossed = (svg, [x, y], o) => [['bg', 7], ['body', 3.2]].flatMap(([c, w]) => [1, -1].map((s) => ({ k: 'line', pts: [[x - CROSS, y - CROSS * s], [x + CROSS, y + CROSS * s]], w, c, o }))).reduce(marked, svg);
/** The whole picture, fainter, but its card: the page hides that by its place, first in the picture. */
const faint = (svg, o) => svg.replace(/^(<svg[^>]*>(?:<rect[^>]*\/>)?)([\s\S]*)(<\/svg>)$/, `$1<g opacity="${o.toFixed(2)}">$2</g>$3`);
/** How far out from the middle of the trunk the low back's spot sits, in half trunks. */
const SKIN = 0.85;
/** Where a mark goes: a part of the figure, or the low back. */
function placeOf(j, risk) {
  if (risk !== 'low back') return partPoint(j, risk);
  const [skin, mid] = [partPoint(j, 'back'), j.mid]; // at the skin of the back, down by the belt: an arm in front of it is no elbow marked
  return lerp2(j.hip, mid, 0.62).map((v, k) => v + (skin[k] - mid[k]) * SKIN);
}

/**
 * @param lesson index.ts
 * @param o lead: the way in from standing first; from: the way over from the lift just finished, in its place (passage.ts); down: steps of sitting up already done as it begins (put-down.ts); cut: sent away at this second
 */
export function lessonFilm(lesson: Lesson, { lead = false, from = null, down = 0, cut = Infinity, way = 'mend' }: {lead?: boolean, from?: string|null, cut?: number, way?: 'mend'|'right'|'contrast'; down?: number } = {}) {
  const { ex, right, why, risk, look: eye } = lesson;
  const move = moveFor(ex);
  if (!move) return null;
  const intro = from || lead ? filmOf(ex, { lead, from, down }) : null;
  const inSec = intro?.sec || STAND_SEC;
  const spot = (j, part) => ({ k: 'circle', at: toCard(move, placeOf(j, part)) });
  const tw = lesson.wrong && way !== 'right' ? wrongAt(move) : null;
  const bad = tw === null ? null : withMistake(move);
  const says = [];
  const segs = []; // { t0, t1, t2, kind: 'rep' | 'way', a, b, tone, text, on }: moves until t1, stands until t2
  let t = inSec;
  let was = 0;
  const go = ({ kind = 'rep', to, sec, tone = null, look = 0, ring = false }: {kind?: string, to: number, sec: number, tone?: string|null, say?: boolean, look?: number; ring?: boolean }) => {
    if (t > cut) return;
    const from = was;
    const seg = { kind, a: from, b: to, t0: t, t1: t + sec, t2: t + sec + look, tone, ring };
    segs.push(seg);
    t = seg.t2;
    was = to;
  };
  const line = { wrong: lesson.wrong, right, why };
  const spoken = (tone, from) => { if (from <= cut) says.push({ t: from, text: SAY[tone](line[tone]), tone }); return linger(SAY[tone](line[tone])); };
  const slow = (from, to) => Math.max(Math.abs(to - from) * SLOW_SEC, 0.4);
  const cueAt = tw ?? 1; // with nothing wrong to show, the cue sits where the rep turns round
  const mend = () => {
    was = 0;
    const into = Math.max(INTO_SEC, slow(0, tw));
    go({ kind: 'way', to: 1, sec: into, tone: 'wrong', look: Math.max(BEAT_SEC, spoken('wrong', t + into * WORDS_AT) - into * (1 - WORDS_AT)) }); // the words come as it goes wrong
    go({ kind: 'way', to: 2, sec: FIX_SEC }); // no words while it is neither wrong nor right
    was = tw;
    go({ to: tw, sec: 0, tone: 'right', look: spoken('right', t), ring: true }); // it stands there done right, the muscle lit
  };
  if (tw !== null && way === 'contrast') { go({ to: 1, sec: slow(0, 1) }); go({ to: 0, sec: slow(0, 1) }); }
  if (tw !== null) mend();
  else go({ to: cueAt, sec: slow(0, cueAt), tone: 'right', look: Math.max(LOOK_SEC, spoken('right', t) - slow(0, cueAt)), ring: true });
  const whySec = spoken('why', t);
  const back = slow(was, 1) * Number(was < 1) + slow(1, 0);
  if (was < 1) go({ to: 1, sec: slow(was, 1), tone: 'why' });
  go({ to: 0, sec: slow(was, 0), tone: 'why' });
  if (segs.at(-1)?.b === 0 && whySec > back && t <= cut) { segs.at(-1).t2 += whySec - back; t = segs.at(-1).t2; }
  if (cut < Infinity && segs.length) t = home(segs, { bad, tw, slow, cut });
  const sec = t;

  const segAt = (s) => (s < inSec || s >= sec ? null : segs.find((g) => s < g.t2) ?? null);
  const through = (g, s) => lerp(g.a, g.b, ease((s - g.t0) / (g.t1 - g.t0 || 1)));
  const rep = (s) => { const g = segAt(s); if (s >= sec) return repPhase(move.tempo, s - sec, move.starts); return !g ? 0 : g.kind === 'rep' ? through(g, s) : 0; };
  const box = repBox(move);
  const svgWay = (g, s) => {
    const x = through(g, s);
    const o = Math.min(clamp((x - 0.6) / 0.4), clamp((2 - x) / 0.7)); // comes as it goes wrong, fades as it is put right
    const svg = waySvg(bad, x).replace(`0 0 ${PIC} ${PIC}`, box).replace(/aria-label="[^"]*"/, `aria-label="${move.name}: ${g.tone === 'wrong' ? `the mistake, ${lower(lesson.wrong)}` : `put right, ${lower(right)}`}"`);
    if (o <= 0.02) return svg;
    const dim = faint(svg, 1 - (1 - FAINT) * o);
    const mark = spot(wayFrame(bad, x).j, risk ?? eye); // no ring here: it means "like this", and readers copied what wore it
    return crossed(dim, mark.at, o);
  };
  return {
    ex, lesson, sec, says, at: rep, rep: repSec(ex), over: intro?.over,
    step: (s) => (s < inSec ? -1 : 0),
    line: (s) => { const g = segAt(s); return s < inSec || (g?.tone === 'wrong' && s < g.t0 + (g.t1 - g.t0) * WORDS_AT) ? null : g?.tone ? { text: line[g.tone], tone: g.tone } : g ? null : { text: right, tone: 'right' }; },
    pose: (s) => { const g = segAt(s); if (!g) return { from: rep(s), to: rep(s), u: 0 }; const ends = (v) => (g.kind === 'rep' ? v : ['start', 'mistake', tw][v]); return { from: ends(g.a), to: ends(g.b), u: ease((s - g.t0) / (g.t1 - g.t0 || 1)) }; },
    without: (s) => (s >= sec ? filmOf(ex) : lessonFilm(lesson, { lead, from, down, way, cut: s })),
    joints: (s) => { if (s < inSec && intro) return intro.joints(s); const g = segAt(s); return g?.kind === 'way' ? wayFrame(bad, through(g, s)).j : jointsOf(move, rep(s)); },
    box: (s) => (s < inSec && intro ? intro.box(s) : box.split(' ').map(Number)),
    svg: (s) => {
      if (s < inSec && intro) return intro.svg(s);
      const g = segAt(s);
      if (g?.kind === 'way') return svgWay(g, s);
      const o = g?.ring && eye ? Math.min(clamp((s - g.t0) / EASE_SEC), clamp((g.t2 - s) / EASE_SEC)) : 0;
      const svg = cardSvg(move, rep(s), { mode: 'demo', clean: true, sec: s, phase: (q) => rep(Math.max(q, inSec)), box });
      return o > 0.02 ? marked(svg, { ...spot(jointsOf(move, rep(s)), eye), ...RING, o }) : svg;
    },
  };
}

/** Sent away: the move it is in is finished, a mistake is put right first, and it goes back to where a rep starts. No more words. */
function home(segs, { bad, tw, slow, cut }) {
  let last = segs.at(-1);
  last.t2 = Math.max(last.t1, Math.min(last.t2, cut));
  const add = (g) => { segs.push({ tone: null, ring: false, ...g, t0: last.t2, t1: last.t2 + g.sec, t2: last.t2 + g.sec }); last = segs.at(-1); };
  if (bad && last.kind === 'way' && last.b === 1) add({ kind: 'way', a: 1, b: 2, sec: FIX_SEC });
  const at = last.kind === 'way' ? tw : last.b;
  if (at > 0) add({ kind: 'rep', a: at, b: 0, sec: slow(at, 0) });
  return last.t2;
}

type How = Parameters<typeof lessonFilm>[1];
/** The film there is time for: with the way in when it fits, else the lesson alone, else null (the page then makes the rest long enough). */
export function lessonFor(lesson: Lesson, { first, room, from = null, down = 0, way = 'mend' }: {first: boolean, room: number, from?: string|null, down?: number, way?: How['way']}) {
  return [...(from ? [{ from, down }] : []), ...(first ? [{ lead: true }] : []), {}].map((o: How) => [o, lessonFilm(lesson, { ...o, way })] as const).find(([o, f]) => f && (!o.from || f.over) && f.sec <= room - REPS_AFTER_SEC)?.[1] ?? null;
}
