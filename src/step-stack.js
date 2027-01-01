/**
 * The steps, stacked like directions on a map (Eric, Dec 22: "a stacking model ... starting with the next segment, but you
 * could also scale that out"): the one you are in on top, tall, its time left the biggest thing on it over a bar that
 * fills to its end; under it the next ones, a row each, with their length and what they ask. As many as fit,
 * then one line for the rest of the ride. The target column lines up, so what changes from step to step is read down it.
 *
 * stackModel says what is true, stackSvg draws it in a box of any height, so any view can take it. Your own number is not
 * here: it stands with its zones (wideCell in cluster-draw.js).
 */
import { bandOf, stepName } from './plan.js';
import { cap, esc, f1 } from './cluster-draw.js';
import { left, length } from './kit/time/clock.js';

/** This close to the change, the next step comes forward. */
export const SOON_MS = 10000;
/** More intervals than this are said as a number, not drawn. */
const MAX_TICKS = 12;
/** Heights: the step you are in, the least and most it takes; a row; the line for the rest of the ride. */
const NOW_H = [108, 128];
export const ROW_H = [42, 54];
/** With every step in sight and room to spare, the step you are in takes it: its time left is the number to read from afar. */
const NOW_MOST = 188;
export const GAP = 5;
const REST_H = 26;
/** The shortest box it is drawn in: this step and one more. */
export const STACK_MIN = NOW_H[0] + GAP + ROW_H[0];
/** A name longer than this is cut, so it never runs into the length beside it. */
const NAME_MAX = 15;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** One step of the stack. @param {import('./plan.js').Step} s @param {[number, number]} band */
function item(s, band) {
  const word = s.label ?? (s.kind === 'work' ? 'interval' : stepName(s, 0));
  return { kind: s.kind, word: word.toLowerCase(), rep: s.rep ?? 0, named: Boolean(s.label), ms: s.ms, lo: s.kind === 'rest' ? 0 : band[0], hi: band[1], open: s.kind === 'rest' };
}

/**
 * @param {{plan: import('./plan.js').Plan|null, mode: 'power'|'hr', anchor: number, band?: [number, number]|null}} o
 *   band: the coach's own band this second, as the voice says it (a −2 tap moves it); without it, the step's;
 *   fallback: what to ride by while the coached sensor is lost
 * @returns {object|null} null with no step to draw (a free ride, or after the last one)
 */
export function stackModel({ plan, mode, anchor, band = null, fallback = null }) {
  const step = plan && !plan.done ? plan.current() : null;
  if (!step) return null;
  const leftMs = plan.left();
  const later = plan.steps.slice(plan.idx + 1).map((s) => item(s, bandOf(s, mode, anchor)));
  return {
    mode, unit: mode === 'hr' ? 'bpm' : 'W', now: { ...item(step, band ?? bandOf(step, mode, anchor)), standIn: standIn(fallback) }, later, leftMs,
    done: step.ms ? clamp(1 - leftMs / step.ms, 0, 1) : 0,
    soon: leftMs <= SOON_MS,
    reps: plan.reps(), repsDone: plan.steps.slice(0, plan.idx).filter((s) => s.kind === 'work').length,
  };
}

/** A target in as few marks as it takes: "212–240 W", "under 110 W". */
export const targetText = (b, unit) => b.standIn ?? (b.open ? `under ${b.hi} ${unit}` : `${b.lo}\u2013${b.hi} ${unit}`);

/**
 * With the coached sensor gone the step's own target can't be followed, so what to ride by instead stands in its place, as the
 * voice said it once (spotlight.js fallbackTarget; critics, ADR 0094).
 * @param {{by: string, detail: string}|null} [f] @returns {string|undefined} "Feel 6–7 of 10", "about 165 bpm"
 */
export const standIn = (f) => (f ? (f.by === 'feel' ? cap(`${/^\d/.test(f.detail) ? 'feel ' : ''}${f.detail.replace(/ \(.*\)$/, '')}`) : f.detail) : undefined);

/** A step's name, with its number when the ride has several: "Interval 3", "Rest", "Easy spin". */
const nameOf = (b, reps, most = NAME_MAX) => { const n = cap(b.word); return b.kind === 'work' && !b.named && reps > 1 ? `${n} ${b.rep}` : n.length > most ? `${n.slice(0, most - 1)}\u2026` : n; };

/** The stack in words, for a screen reader: this step and the next. */
export function stackSaid(m) {
  const count = m.now.kind === 'work' && m.reps > 1 ? ` ${m.now.rep} of ${m.reps}` : '';
  const [next] = m.later;
  return `${m.now.word}${count}, ${left(m.leftMs)} left, ${targetText(m.now, m.unit)}, ${next ? `then ${next.word} ${length(next.ms)}, ${targetText(next, m.unit)}` : 'then the finish'}`;
}

/** Narrower than this a row of ticks reads as a number, 10000 (four critics, ADR 0094), so the number itself is said. */
const TICK_MIN = 9;

/** The count said as a number, "10 of 12", with air after it. */
const COUNT_W = 40;

/** Interval ticks from x on, in the room there is: ridden filled, this one lit, still to come hollow. Said as a number when too many, and not at all where even that has no room. */
export function repTicks(m, x, y, room = 100) {
  if (m.reps < 2) return '';
  const gap = m.reps > 6 ? 3 : 4;
  const w = Math.min(13, Math.floor((room + gap) / m.reps - gap));
  if (room < COUNT_W) return ''; // "Easy spin, 2–3 of 10" takes the whole line: the count was drawn into it, and the name says which one it is
  if (m.reps > MAX_TICKS || w < TICK_MIN) return `<text class="ss-word" x="${f1(x)}" y="${y + 12}">${Math.min(m.reps, m.repsDone + (m.now.kind === 'work' ? 1 : 0))} of ${m.reps}</text>`;
  const x0 = x;
  return Array.from({ length: m.reps }, (_, i) => {
    const s = i < m.repsDone ? 'done' : i === m.repsDone && m.now.kind === 'work' ? 'now' : 'left';
    return `<rect class="ss-tick" data-s="${s}" x="${f1(x0 + i * (w + gap))}" y="${s === 'now' ? y - 3 : y}" width="${w}" height="${s === 'now' ? 18 : 12}" rx="3"/>`;
  }).join('');
}

/** The coach's button (coach-me in ride.html) stands in the step you are in, at its right: this wide, this high, this far up. */
const COACH = { w: 60, h: 52, up: 21 };
/** The word "left" after the time, and air on both sides. */
const LEFT_W = 75;
/** About how wide words are set, so nothing is drawn into the next thing: 18 px and 21 px bold figures and letters. */
const wide = (t, size) => t.length * size * 0.56;

/**
 * How a box of this height is shared: the step you are in, then whole rows, then the line for the rest when not all fit.
 * Paused, the sign takes the foot of the drawing: what stays keeps its place and its size, and the last rows give way.
 * @param {number} h @param {number} later how many steps are still to come @param {number} [riding] the height it has while the ride goes on
 */
export function stackFit(h, later, riding = h) {
  if (riding > h) {
    const was = stackFit(riding, later);
    const nowH = Math.min(was.nowH, h - REST_H);
    if (nowH + was.rows * (was.rowH + GAP) + (was.all ? 0 : REST_H) <= h) return { ...was, nowH };
    return { rows: was.rows && Math.min(was.rows, Math.floor((h - nowH - REST_H) / (was.rowH + GAP))), all: false, nowH, rowH: was.rowH };
  }
  const room = h - NOW_H[0];
  const want = later + 1; // the finish is a row too
  const all = Math.floor(room / (ROW_H[0] + GAP)) >= want;
  const rows = all ? want : Math.max(0, Math.floor((room - REST_H) / (ROW_H[0] + GAP)));
  const nowH = clamp(h - (all ? 0 : REST_H) - rows * ((all ? ROW_H[1] : ROW_H[0]) + GAP), NOW_H[0], all ? NOW_MOST : NOW_H[1]);
  const rowH = rows ? clamp((h - nowH - (all ? 0 : REST_H)) / rows - GAP, ...ROW_H) : 0;
  return { rows, all, nowH, rowH };
}

/**
 * @param {ReturnType<typeof stackModel>} m
 * @param {{x?: number, y?: number, w?: number, h: number, riding?: number}} o where it goes; riding: as in stackFit
 */
export function stackSvg(m, { x = 20, y = 0, w = 372, h, riding = h }) {
  const { rows, all, nowH, rowH } = stackFit(h, m.later.length, riding);
  const [l, r] = [x + 14, x + w - 14];
  const t = left(m.leftMs);
  const base = y + nowH - 27;
  const free = w - 28 - COACH.w - 8 - LEFT_W; // beside the coach's button
  const size = Math.min(t.length > 5 ? 50 : 100, Math.floor((nowH - 27 - 36) / 0.73), Math.floor(free / ((t.length - 1) * 0.62 + 0.3))); // figures stand 0.73 of their size
  const name = nameOf(m.now, m.reps);
  const aim = targetText(m.now, m.unit);
  const ticksAt = l + wide(name, 20) + 10;
  const p = [
    `<rect class="ss-now" x="${x + 1.5}" y="${f1(y + 1.5)}" width="${w - 3}" height="${f1(nowH - 3)}" rx="14"/>`,
    // how far through, the same bar as on every other view, under the figures and never behind them
    `<rect class="st-bg" x="${l}" y="${f1(y + nowH - 17)}" width="${r - l}" height="7" rx="3.5"/><rect class="st-fill" x="${l}" y="${f1(y + nowH - 17)}" height="7" rx="3.5" style="width:${f1((r - l) * m.done)}px"/>`,
    `<text class="ss-name" x="${l}" y="${f1(y + 26)}">${esc(name)}</text><text class="ss-aim" x="${r}" y="${f1(y + 27)}" text-anchor="end">${esc(aim)}</text>`,
    `<text class="ss-t" x="${l - 2}" y="${f1(base)}" style="font-size:${f1(size)}px">${t}<tspan class="ss-left" dx="8">left</tspan></text>`,
    repTicks(m, ticksAt, y + 14, r - wide(aim, 21) - 12 - ticksAt), // beside the name they count
    `<rect class="ss-coach" x="${r - COACH.w}" y="${f1(y + nowH - COACH.up - COACH.h)}" width="${COACH.w}" height="${COACH.h}"/>`, // the place of the coach's button
  ];
  for (let i = 0; i < rows; i++) {
    const b = m.later[i];
    const top = y + nowH + GAP + i * (rowH + GAP);
    const ty = f1(top + rowH / 2 + 6.5);
    p.push(`<g class="ss-row" data-kind="${b?.kind ?? 'finish'}" data-soon="${m.soon && i === 0}"><rect x="${x + 1}" y="${f1(top)}" width="${w - 2}" height="${f1(rowH)}" rx="11"/>`
      + `<text class="ss-rn" x="${l}" y="${ty}">${i ? '' : '<tspan class="ss-next">Next: </tspan>'}<tspan>${b ? esc(nameOf(b, m.reps, i ? NAME_MAX : 10)) : 'Finish'}</tspan></text><text class="ss-rl" x="${x + 217}" y="${ty}" text-anchor="end">${b ? length(b.ms) : ''}</text><text class="ss-rt" x="${r}" y="${ty}" text-anchor="end">${b ? esc(targetText(b, m.unit)) : ''}</text></g>`);
  }
  if (!all) {
    const rest = m.later.slice(rows);
    const min = Math.max(1, Math.round(rest.reduce((a, b) => a + b.ms, 0) / 60000));
    p.push(`<text class="ss-more" x="${l}" y="${f1(y + nowH + rows * (rowH + GAP) + 21)}">${!rest.length ? 'then the finish' : rows || rest.length < 2 ? `then ${rest.length} more ${rest.length === 1 ? 'step' : 'steps'}, ${min} min` : `Next: ${esc(nameOf(rest[0], m.reps))} ${length(rest[0].ms)}, then ${rest.length - 1} more`}</text>`);
  }
  return `<g class="ss">${p.join('')}</g>`;
}
