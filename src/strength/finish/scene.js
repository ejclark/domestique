/**
 * The finish page, wide, as one drawing: day one's lifter where the climb starts and today's lifter on top of it, time across
 * and progress up; under it the lifts that grew most, then the question and what comes next. The TV pictures and the app draw it from here.
 * Pure: values in, an SVG out. The lifter himself is handed in as pictures, { then, now }, 440 x 900 with a clear background.
 */
const INK = '#dbe4f2', MUTE = '#8fa0c0', PINK = '#e0559a', HILL = '#7d3c62', LINE = '#a0527f', SLATE = '#55638a', GROUND = '#141c2e', RULE = '#22304f', CYAN = '#22d3ee';
const DAY = 86400000;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clamp = (v, a, b) => Math.min(Math.max(v, a), b), ease = (x) => 0.5 - Math.cos(Math.PI * clamp(x, 0, 1)) / 2;
const text = (x, y, s, size, { fill = INK, anchor = 'start', head = false, o = 1 } = {}) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-family="${head ? 'Space Grotesk' : 'Manrope'}, sans-serif" font-weight="${head ? 700 : 600}" opacity="${o}">${s}</text>`;
/** The top of the scale, in percent. One scale from the first day to the last, so a week in January and one in February are drawn alike; only someone past it gets a longer one. */
export const topOf = (more) => [40, 60, 80, 120, 160, 240, 320].find((n) => n >= more * 100) ?? 480;
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], date = (t) => { const d = new Date(t); return `${months[d.getMonth()]} ${d.getDate()}`; };

const X0 = 190, X1 = 1800, BASE = 700, SLAB = 22, RISE = 296, WIDEST = 46, LEDGE = 44, TALL = 366, WIDE = (TALL * 440) / 900;

/** Where things stand, worked out once so a test can hold them apart. */
export function layout(view, end) {
  const pts = view.points, t0 = pts[0].at, t1 = Math.max(end, pts.at(-1).at), top = topOf(view.more);
  const x = (t) => X0 + ((t - t0) / (t1 - t0)) * (X1 - X0), y = (more) => BASE - SLAB - clamp((more * 100) / top, -0.05, 1) * RISE;
  const now = view.first ? X0 : x(pts.at(-1).at);
  return { top, x, y, then: X0, now, t1, home: !view.first && now > X1 - 130 };
}

/**
 * Every workout as one step: where it begins and ends, and how high it stands. A day with no gain is still a step, SLAB high.
 * Between two times away the steps are all one width, so a step reads as a workout and not as a date.
 */
export function steps(view, end) {
  const { x, y, home } = layout(view, end), pts = view.points, runs = [], out = [];
  pts.forEach((p, i) => { if (!i || p.away) runs.push([]); runs.at(-1).push(p); });
  for (const run of runs) {
    const a = x(run[0].at), b = x(run.at(-1).at), wide = run.length > 1 ? Math.min((b - a) / (run.length - 1), WIDEST) : WIDEST;
    run.forEach((p, i) => { const from = run.length > 1 ? a + (i * (b - a)) / (run.length - 1) - wide / 2 : a - wide / 2; out.push({ from, to: from + wide, foot: from + wide / 2, top: y(p.more), away: p.away }); });
  }
  if (home) out.at(-1).to += LEDGE;
  return out;
}

/** The climb, built of his workouts, and the two of him. t: seconds since the page came up. */
function climb({ view, end, body, ahead = [] }, t) {
  const { top, x, y, now: nx, t1, home } = layout(view, end), pts = view.points, last = pts.at(-1), all = steps(view, end), n = pts.length;
  // the steps land one by one, and he walks up as they do
  const u = view.first ? 1 : clamp((t - 0.5) / 1.8, 0, 1) * n, on = clamp(Math.ceil(u) - 1, 0, n - 1), px = (s) => s.foot, prev = all[Math.max(on - 1, 0)], w = ease(u - on);
  const go = px(prev) + (px(all[on]) - px(prev)) * w, gy = prev.top + (all[on].top - prev.top) * w;
  const near = nx - X0 < WIDE * 0.95, him = (src, cx, foot, o) => `<image href="${src}" x="${(cx - WIDE / 2).toFixed(1)}" y="${(foot - TALL * 0.985).toFixed(1)}" width="${WIDE}" height="${TALL}" opacity="${o}"/>`;
  // the scale, faint, from the clear side of him; nothing to measure while he is level
  const from = nx < 560 ? nx + 230 : 416, scale = Math.round(view.more * 100) < 2 ? '' : [2, 4].map((k) => { const h = y((top * k) / 400); return `<path d="M${from} ${h} H1866" stroke="${RULE}" stroke-width="2"/>${text(from - 16, h + 10, `+${(top * k) / 4}%`, 30, { fill: MUTE, anchor: 'end' })}`; }).join('');
  // the workouts still to come: empty places, as wide as the steps, up to the flag
  const to = ahead.filter((d) => d > last.at + DAY / 2 && d <= t1), a0 = all.at(-1).foot, gapw = to.length ? (x(to.at(-1)) - a0) / to.length : 0, wd0 = Math.min(gapw, WIDEST) - 6;
  const open = to.map((_, i) => `<rect x="${(a0 + (i + 1) * gapw - wd0 / 2).toFixed(1)}" y="${BASE - SLAB}" width="${wd0.toFixed(1)}" height="${SLAB}" fill="none" stroke="${SLATE}" stroke-width="2.5" opacity="0.5"/>`).join('');
  const hill = all.map((s, i) => { const o = clamp(u - i, 0, 1), now = i === n - 1; if (!o) return '';
    const gap = 3, fall = (1 - ease(o)) * -26, l = s.from + gap / 2, wd = s.to - s.from - gap, away = s.away ? `<path d="M${(all[i - 1].to + 12).toFixed(1)} ${all[i - 1].top + 5} H${(s.from - 8).toFixed(1)}" stroke="${MUTE}" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 18"/>` : '';
    return `${away}<g opacity="${o.toFixed(2)}" transform="translate(0 ${fall.toFixed(1)})"><rect x="${l.toFixed(1)}" y="${s.top.toFixed(1)}" width="${wd.toFixed(1)}" height="${(BASE - s.top).toFixed(1)}" fill="${HILL}" opacity="${now ? 0.95 : 0.55}"/><rect x="${l.toFixed(1)}" y="${s.top.toFixed(1)}" width="${wd.toFixed(1)}" height="10" fill="${now ? PINK : LINE}"/></g>`; }).join('');
  const flag = `<path transform="translate(${home ? (all.at(-1).to - 6).toFixed(1) : X1} ${home ? all.at(-1).top : BASE})" opacity="${home ? ease((t - 2.3) / 0.4) : 1}" d="M0 0 V-104 h50 l-13 19 l13 19 h-50" stroke="${home ? INK : MUTE}" stroke-width="7" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
  // under the climb, how many workouts made it; under the empty places, what they are
  const mid = (all[0].foot + nx) / 2, room = nx - X0, count = room > 560 ? `${n} workouts, a step each` : room > 330 ? `${n} workouts` : '', later = to.length > 4 ? text((nx + X1) / 2, BASE + 46, 'still to come', 34, { fill: MUTE, anchor: 'middle' }) : '';
  return `${scale}<path d="M53 ${BASE} H1866" stroke="${SLATE}" stroke-width="4"/>${open}${hill}${flag}
  ${view.first ? '' : him(body.then, X0, all[0].top, near ? 0.32 : 0.8)}${him(body.now, view.first ? X0 : go, view.first ? all[0].top : gy, 1)}
  ${text(X0, BASE + 46, 'day one', 34, { fill: MUTE, anchor: 'middle' })}${view.first ? '' : nx > X0 + 150 ? text(nx, BASE + 46, date(last.at), 34, { anchor: 'middle' }) : ''}
  ${count && text(mid, BASE + 46, count, 34, { anchor: 'middle' })}${later}${nx < 1640 ? text(1866, BASE + 46, date(t1), 34, { fill: MUTE, anchor: 'end' }) : ''}`;
}

/** The one number, big, in the open room beside him: ahead of him, or behind him once the way ahead is short. */
function number({ view, end, grown }, t) {
  if (view.first) return text(330, 196, 'Day one is in', 104, { head: true }) + text(334, 262, 'your climb starts here', 42, { fill: MUTE });
  const { now } = layout(view, end), left = now < 980, x = left ? Math.max(now, X0 + WIDE * 0.6) + 170 : now - 165, anchor = left ? 'start' : 'end', pct = Math.round(view.more * 100), o = ease((t - 1.7) / 0.6);
  // under 2% is inside the noise of one more rep on one lift: no number for that
  const big = pct >= 2 ? `Lifting about ${pct}% more` : `${view.points.length} workouts in`, under = pct >= 2 ? (view.points.at(-1).away ? 'than on day one. Good to see you back' : 'than on day one, all your lifts together') : grown.length ? `${grown[0].name} is up already` : pct > -2 ? 'about level with day one' : 'just under day one';
  return `<g opacity="${o}">${text(x, 176, big, 88, { head: true, anchor })}${text(x, 236, esc(under), 38, { fill: MUTE, anchor })}</g>`;
}

/** A dumbbell as heavy as it is: a plate for every 5 lb, day one's in slate and what came on since in pink. */
function dumbbell(cx, cy, from, to, o, per) {
  const side = (dir) => Array.from({ length: Math.ceil(to / 5) }, (_, i) => { const a = i * 5, z = Math.min(a + 5, to), cut = clamp(from, a, z), bar = (p, q, fill, op) => { const l = 27 + p * per + 1, w = (q - p) * per - 2; return w > 0.5 ? `<rect x="${(dir > 0 ? l : -l - w).toFixed(1)}" y="-37" width="${w.toFixed(1)}" height="74" rx="2.5" fill="${fill}" opacity="${op}"/>` : ''; }; return bar(a, cut, '#7f8fb8', 1) + bar(cut, z, PINK, o); }).join('');
  return `<g transform="translate(${cx} ${cy})"><rect x="-30" y="-7" width="60" height="14" rx="3" fill="#aeb9d6"/>${side(1)}${side(-1)}</g>`;
}
/** Reps as strokes, the same way. */
const strokes = (x, cy, from, to, o) => Array.from({ length: Math.min(to, 30) }, (_, i) => `<rect x="${x + i * 11}" y="${cy - 30}" width="6" height="60" rx="3" fill="${i < from ? '#7f8fb8' : PINK}" opacity="${i < from ? 1 : o}"/>`).join('');

/** What grew most, day one to today: { name, unit, from, to }, three at most; to is null on a first day. */
function lifts(list, t) {
  if (!list.length) return '';
  const small = (s) => `<tspan font-size="32" fill="${MUTE}" font-family="Manrope" font-weight="600" dx="9">${s}</tspan>`, lb = list.filter((l) => l.unit === 'lb').map((l) => l.to ?? l.from), per = Math.min(2.4, 76 / Math.max(...lb, 1)), first = list[0].to === null, cy = 868;
  const lead = (first ? ['Where', 'you start'] : ['Up the most', 'since day one']).map((s, i) => text(53, 862 + i * 36, s, 30, { fill: MUTE })).join('');
  return lead + list.map((l, i) => { const x = 290 + i * 530, o = ease((t - 2.4 - i * 0.25) / 0.5), to = l.to ?? l.from, wide = Math.max(l.unit === 'lb' ? 60 + 2 * Math.max(...lb) * per : to * 11, 130);
    return `${text(x, 808, esc(l.name), 36)}${l.unit === 'lb' ? dumbbell(x + 30 + to * per, cy, l.from, to, o.toFixed(2), per) : strokes(x, cy, l.from, to, o.toFixed(2))}${text(x + wide + 26, cy + 20, `${l.from}${l.to === null ? '' : `<tspan fill="${MUTE}" dx="10">→</tspan><tspan dx="10">${l.to}</tspan>`}${small(l.unit)}`, 54, { head: true })}`; }).join('');
}

const mic = (t) => `<g transform="translate(95 1008)"><circle r="${(46 + 5 * Math.sin(t * 3)).toFixed(1)}" fill="${CYAN}" opacity="0.2"/><g role="img" aria-label="microphone" stroke="#040a16" stroke-width="5" fill="none" stroke-linecap="round"><circle r="38" fill="${CYAN}" stroke="none"/><rect x="-8" y="-21" width="16" height="27" rx="8" fill="#040a16" stroke="none"/><path d="M-15 0 C-15 18 15 18 15 0 M0 14 L0 22"/></g></g>`;

/**
 * @param {{view: object, end: number, name: string, grown: {name: string, unit: string, from: number, to: number|null}[], ahead?: number[], next: {day: string, focus: string}|null, body: {then: string, now: string}}} d
 * @param {number} [t] seconds since the page came up; left out: everything in place
 */
export function finishScene(d, t = 99) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" class="finish-scene"><rect width="1920" height="1080" fill="#040a16"/>
  <path d="M57 74 l9 9 l17 -20" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${text(99, 86, esc(d.name), 38)}
  ${climb(d, t)}${number(d, t)}${lifts(d.grown, t)}
  <path d="M53 934 H1866" stroke="${RULE}" stroke-width="2"/>${mic(t === 99 ? 0 : t)}${text(160, 1030, 'How hard was it, 1 to 10?', 60, { head: true })}
  ${Array.from({ length: 10 }, (_, i) => `<rect x="${920 + i * 34}" y="${1030 - (14 + i * 6.4)}" width="24" height="${14 + i * 6.4}" rx="5" fill="#1d6a7c"/>`).join('')}
  ${d.next ? text(1866, 984, esc(d.next.day), 32, { fill: CYAN, anchor: 'end' }) + text(1866, 1032, esc(d.next.focus), 42, { head: true, anchor: 'end' }) : ''}</svg>`;
}
