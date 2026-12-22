/**
 * The road: the step you are in and the one behind it, drawn on the scale of the number they ask for (Eric, Dec 22:
 * "interval 1 of 5" on top and "next: rest" at the foot are two blocks of text about one thing, "taxing to read"; he
 * wants the intervals tied "to like the metrics that the interval is tracking or the range ... that it's zooming in on").
 *
 * Along: time, longer is more. Up: watts or heart rate, whichever the coach is coaching. Each block stands at its own
 * target range, so the marker, your live number, is inside the block when you are on target and shows which way to
 * go when you are not; the marker walks to the block's end as the step runs out, and the next block shows where it has
 * to go then. No trace of where it has been: a graph over time is for after the ride.
 *
 * roadModel says what is true, roadSvg draws it in a box of any height, so any view can take it.
 */
import { bandOf, stepName } from './plan.js';
import { POWER_ZONES, HR_ZONES } from './zones.js';
import { clockText, esc, f1, span } from './cluster-draw.js';

/** This close to the change, the next block comes forward. */
export const SOON_MS = 10000;
/** How much of the road the current step may take, so a 30 s sprint and a 20 min warm-up both stay readable. */
const SHARE = [0.36, 0.66];
/** More intervals than this are said as a number, not drawn. */
const MAX_TICKS = 12;
/** A step with no floor (a rest is "under 110 W") is drawn down to this share of its ceiling to set the scale. */
const FLOOR = 0.6;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** One step on the road. @param {import('./plan.js').Step} s @param {[number, number]} band */
function block(s, band) {
  const open = s.kind === 'rest';
  return { kind: s.kind, word: (s.label ?? (s.kind === 'work' ? 'interval' : stepName(s, 0))).toLowerCase(), ms: s.ms, lo: open ? 0 : band[0], hi: band[1], open };
}

/**
 * @param {{plan: import('./plan.js').Plan|null, mode: 'power'|'hr', anchor: number, zoneAnchor?: number, value: number|null, band?: [number, number]|null}} o
 *   band: the coach's own band this second, as the voice says it (a −2 tap moves it); without it, the step's
 * @returns {object|null} null with no step to draw (a free ride, or after the last one)
 */
export function roadModel({ plan, mode, anchor, value, band = null }) {
  const step = plan && !plan.done ? plan.current() : null;
  if (!step) return null;
  const now = block(step, band ?? bandOf(step, mode, anchor));
  const after = plan.next();
  const next = after ? block(after, bandOf(after, mode, anchor)) : null;
  // the scale zooms in on what these two steps ask for, never on less than half of the number itself
  const all = [now, next].filter(Boolean);
  let lo = Math.min(...all.map((b) => (b.open ? b.hi * FLOOR : b.lo)));
  let hi = Math.max(...all.map((b) => b.hi));
  const least = hi * (mode === 'hr' ? 0.2 : 0.45);
  const pad = Math.max((hi - lo) * 0.16, (least - (hi - lo)) / 2);
  [lo, hi] = [Math.max(0, lo - pad), hi + pad];
  const leftMs = plan.left();
  const v = Number.isFinite(value) && value > 0 ? value : null;
  return {
    mode, unit: mode === 'hr' ? 'bpm' : 'W', anchor, value: v, scale: [lo, hi], now, next, leftMs,
    done: step.ms ? clamp(1 - leftMs / step.ms, 0, 1) : 0,
    share: next ? clamp(step.ms / (step.ms + after.ms), ...SHARE) : 0.8,
    soon: Boolean(next) && leftMs <= SOON_MS,
    reps: plan.reps(), rep: step.rep ?? 0, repsDone: plan.steps.slice(0, plan.idx).filter((s) => s.kind === 'work').length,
    state: v === null ? 'none' : v < now.lo ? 'under' : v > now.hi ? 'over' : 'on',
  };
}

/** A target in as few marks as it takes: "212–240 W", "under 110 W". */
export const targetText = (b, unit) => (b.open ? `under ${b.hi} ${unit}` : `${b.lo}\u2013${b.hi} ${unit}`);

/** The whole road in words, for a screen reader. */
export function roadSaid(m) {
  const count = m.now.kind === 'work' && m.reps > 1 ? ` ${m.rep} of ${m.reps}` : '';
  const then = m.next ? `then ${m.next.word} ${span(m.next.ms)}, ${targetText(m.next, m.unit)}` : 'then the finish';
  return `${m.now.word}${count}, ${clockText(m.leftMs)} left, ${targetText(m.now, m.unit)}, ${then}`;
}

/** Interval ticks, right-aligned to x: ridden filled, this one lit, still to come hollow. */
export function repTicks(m, x, y) {
  if (m.reps < 2) return '';
  if (m.reps > MAX_TICKS) return `<text class="rw-word" x="${x}" y="${y + 12}" text-anchor="end">${Math.min(m.reps, m.repsDone + (m.now.kind === 'work' ? 1 : 0))} of ${m.reps}</text>`;
  const w = m.reps > 6 ? 8 : 13;
  const gap = 4;
  const x0 = x - m.reps * (w + gap) + gap;
  return Array.from({ length: m.reps }, (_, i) => {
    const s = i < m.repsDone ? 'done' : i === m.repsDone && m.now.kind === 'work' ? 'now' : 'left';
    return `<rect class="rw-tick" data-s="${s}" x="${f1(x0 + i * (w + gap))}" y="${s === 'now' ? y - 3 : y}" width="${w}" height="${s === 'now' ? 18 : 12}" rx="3"/>`;
  }).join('');
}

/** How far ticks for this many intervals reach, so the word beside them knows where to end. */
export const ticksWide = (reps) => (reps < 2 ? 0 : reps > MAX_TICKS ? 74 : reps * (reps > 6 ? 12 : 17) + 4);

/**
 * @param {ReturnType<typeof roadModel>} m
 * @param {{x?: number, y?: number, w?: number, h: number, zone?: number, far?: boolean}} o where it goes; zone: the lit zone's index
 */
export function roadSvg(m, { x = 20, y = 0, w = 372, h, zone = -1, far = false }) {
  const [lo, hi] = m.scale;
  const Y = (v) => y + h - ((clamp(v, lo, hi) - lo) / (hi - lo)) * h;
  const GUT = 30; // the zones stand on the left, on the same scale
  const x0 = x + GUT + 6;
  const wide = x + w - x0;
  const mid = x0 + wide * m.share;
  const nowX = x0 + 14 + (mid - x0 - 26) * m.done;
  const p = [];

  const zones = m.mode === 'hr' ? HR_ZONES : POWER_ZONES;
  zones.forEach((z, i) => {
    const [a, b] = [z.lo * m.anchor, Math.min(z.hi * m.anchor, hi)];
    if (b <= lo || a >= hi) return;
    const [top, bottom] = [Y(b), Y(a)];
    if (bottom - top < 3) return;
    p.push(`<rect class="rw-z" data-on="${i === zone}" x="${x}" y="${f1(top + 1)}" width="${GUT - 4}" height="${f1(bottom - top - 2)}" rx="3"/>`);
    if (bottom - top > 15) p.push(`<text class="rw-zl" data-on="${i === zone}" x="${x + (GUT - 4) / 2}" y="${f1((top + bottom) / 2 + 4.5)}" text-anchor="middle">Z${i + 1}</text>`);
  });

  /** A block: its outline, and the edges asked for as numbers on it. An open one runs off the foot. */
  const draw = (b, a, z, cls) => {
    const top = Y(b.hi);
    const bottom = b.open ? y + h : Math.max(top + 14, Y(b.lo));
    const d = b.open ? `M ${f1(a)} ${f1(bottom)} V ${f1(top + 8)} Q ${f1(a)} ${f1(top)} ${f1(a + 8)} ${f1(top)} H ${f1(z - 8)} Q ${f1(z)} ${f1(top)} ${f1(z)} ${f1(top + 8)} V ${f1(bottom)}`
      : `M ${f1(a + 8)} ${f1(top)} H ${f1(z - 8)} Q ${f1(z)} ${f1(top)} ${f1(z)} ${f1(top + 8)} V ${f1(bottom - 8)} Q ${f1(z)} ${f1(bottom)} ${f1(z - 8)} ${f1(bottom)} H ${f1(a + 8)} Q ${f1(a)} ${f1(bottom)} ${f1(a)} ${f1(bottom - 8)} V ${f1(top + 8)} Q ${f1(a)} ${f1(top)} ${f1(a + 8)} ${f1(top)}`;
    p.push(`<path class="${cls}" d="${d}"/>`);
    return { top, bottom };
  };
  const c = { a: x0, z: mid - 3 };
  const top = Y(m.now.hi);
  const bottom = m.now.open ? y + h : Math.max(top + 14, Y(m.now.lo));
  p.push(`<rect class="rw-fill" x="${f1(c.a)}" y="${f1(top)}" height="${f1(bottom - top)}" rx="8" style="width:${f1(Math.max(0, nowX - c.a))}px"/>`);
  draw(m.now, c.a, c.z, 'rw-now');

  if (m.next) {
    const n = draw(m.next, mid + 3, x + w - 1, 'rw-next');
    const cx = (mid + 3 + x + w) / 2;
    const above = n.top - y > y + h - n.bottom; // on the side with more room
    const ty = above ? n.top - 52 : n.bottom + 20;
    const line = (cls, dy, t) => `<text class="${cls}" x="${f1(cx)}" y="${f1(ty + dy)}" text-anchor="middle">${t}</text>`;
    p.push(line('rw-w', 0, `next: ${esc(m.next.word)}`), line('rw-nl', 24, clockText(m.next.ms)), line('rw-nt', 44, esc(targetText(m.next, m.unit))));
  } else {
    p.push(`<path class="rw-flag" d="M ${f1(mid + 22)} ${f1(top - 8)} v 46 m 0 -46 h 30 l -7 9 l 7 9 h -30"/><text class="rw-nt" x="${f1(mid + 38)}" y="${f1(top + 58)}" text-anchor="middle">finish</text>`);
  }

  let you = '';
  if (m.value !== null) {
    const vy = clamp(Y(m.value), y + 12, y + h - 12);
    // out of the block: a line to the edge to get back to, so the gap is seen before it is read
    const from = m.state === 'under' ? vy - 12 : vy + 12;
    const to = m.state === 'under' ? Math.min(from, bottom) : m.state === 'over' ? Math.max(from, top) : from;
    p.push(`<line class="rw-gap" data-state="${m.state}" data-far="${far}" x1="${f1(nowX)}" x2="${f1(nowX)}" y1="${f1(from)}" y2="${f1(to)}"/>`);
    you = `<circle class="rw-you" data-state="${m.state}" data-far="${far}" cx="${f1(nowX)}" cy="${f1(vy)}" r="11"/>`;
  }
  // the two edges asked for, named where the block begins, or at its end while the line back to it runs there
  const clash = m.value !== null && m.state !== 'on' && nowX < c.a + 52;
  const at = clash ? `x="${f1(c.z - 6)}" text-anchor="end"` : `x="${f1(c.a + 4)}" text-anchor="start"`;
  p.push(`<text class="rw-edge" ${at} y="${f1(top - 7)}">${m.now.open ? `under ${m.now.hi}` : m.now.hi}</text><text class="rw-edge" ${at} y="${f1(bottom + 18)}">${m.now.open ? '' : m.now.lo}</text>`);
  p.push(you);
  return `<g class="rw" data-soon="${m.soon}">${p.join('')}</g>`;
}
