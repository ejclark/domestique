/**
 * The finish, as one drawing: day one's lifter where the climb starts and today's lifter on top of it, time across and progress
 * up, one step a workout; under it the lifts that went up most. finishScene() is the whole wide page, for the TV pictures;
 * climbSvg() is the drawing alone, wide or tall, and the app puts its own question and way on under it. Pure: values in, an SVG
 * out. The lifter himself is handed in as { then, now }: a picture's address, 440 x 900 with a clear background, or an SVG.
 */
const col = (name, hex) => `var(--fin-${name}, ${hex})`; // the page's day and night (strength-finish.css); on its own, night
const INK = col('ink', '#dbe4f2'), MUTE = col('mute', '#8fa0c0'), PINK = col('now', '#e0559a'), HILL = col('hill', '#7d3c62'), LINE = col('line', '#a0527f'), SLATE = col('slate', '#55638a'), RULE = col('rule', '#22304f'), PLATE = col('plate', '#7f8fb8'), BAR = col('bar', '#aeb9d6'), CYAN = '#22d3ee';
const DAY = 86400000;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clamp = (v, a, b) => Math.min(Math.max(v, a), b), ease = (x) => 0.5 - Math.cos(Math.PI * clamp(x, 0, 1)) / 2;
const text = (x, y, s, size, { fill = INK, anchor = 'start', head = false, o = 1 } = {}) => `<text x="${+x.toFixed(1)}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-family="${head ? 'Space Grotesk' : 'Manrope'}, sans-serif" font-weight="${head ? 700 : 600}" opacity="${o}">${s}</text>`;
/** The top of the scale, in percent. One scale from the first day to the last, so a week in January and one in February are drawn alike; only someone past it gets a longer one. */
export const topOf = (more) => [40, 60, 80, 120, 160, 240, 320].find((n) => n >= more * 100) ?? 480;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], date = (t) => { const d = new Date(t); return `${MONTHS[d.getMonth()]} ${d.getDate()}`; };

/**
 * The two shapes. x0, x1: where day one and the last day stand; left, right: the drawing's edges; base: the ground; rise: how high
 * the scale's top is; man: how tall he is; widest: a step at most; ledge: room on the last one for the flag; small: the size of a label.
 */
export const SHAPES = {
  wide: { w: 1920, h: 922, x0: 190, x1: 1800, left: 53, right: 1866, base: 700, slab: 22, rise: 296, man: 366, widest: 46, ledge: 44, small: 34, scaleAt: 416 },
  tall: { w: 824, h: 1000, x0: 92, x1: 752, left: 20, right: 804, base: 630, slab: 16, rise: 196, man: 256, widest: 34, ledge: 26, small: 29, scaleAt: 250 },
};

/** Where things stand, worked out once so a test can hold them apart. */
export function layout(view, end, g = SHAPES.wide) {
  const pts = view.points, t0 = pts[0].at, t1 = Math.max(end, pts.at(-1).at), top = topOf(view.more);
  const x = (t) => g.x0 + (t1 > t0 ? (t - t0) / (t1 - t0) : 0) * (g.x1 - g.x0), y = (more) => g.base - g.slab - clamp((more * 100) / top, -0.05, 1) * g.rise;
  const now = view.first ? g.x0 : x(pts.at(-1).at);
  return { top, x, y, then: g.x0, now, t1, home: !view.first && now > g.x1 - (g.x1 - g.x0) * 0.08 };
}

/**
 * Every workout as one step: where it begins and ends, and how high it stands. A day with no gain is still a step, a slab high.
 * Between two times away the steps are all one width, so a step reads as a workout and not as a date.
 */
export function steps(view, end, g = SHAPES.wide) {
  const { x, y, home } = layout(view, end, g), pts = view.points, runs = [], out = [];
  pts.forEach((p, i) => { if (!i || p.away) runs.push([]); runs.at(-1).push(p); });
  for (const run of runs) {
    const a = x(run[0].at), b = x(run.at(-1).at), wide = run.length > 1 ? Math.min((b - a) / (run.length - 1), g.widest) : g.widest;
    run.forEach((p, i) => { const foot = run.length > 1 ? a + (i * (b - a)) / (run.length - 1) : a; out.push({ from: foot - wide / 2, to: foot + wide / 2, foot, top: y(p.more), away: p.away }); });
  }
  if (home) out.at(-1).to += g.ledge;
  return out;
}

/**
 * The climb, built of his workouts, and the lifter from the start screen at both ends of it: only a shape on day one, drawn whole today. It is one body
 * both times. He shows how a lift is done and never how far anybody has come: the numbers do that (ADR 0096). t: seconds since the page came up.
 */
function climb({ view, end, body, ahead = [] }, t, g) {
  const { top, x, y, now: nx, t1, home } = layout(view, end, g), pts = view.points, last = pts.at(-1), all = steps(view, end, g), n = pts.length, { x0, x1, base, slab, small } = g, label = base + small * 1.35, wide = (g.man * 440) / 900;
  // the steps land one by one, and he walks up as they do
  const u = view.first ? 1 : clamp((t - 0.5) / 1.8, 0, 1) * n, on = clamp(Math.ceil(u) - 1, 0, n - 1), prev = all[Math.max(on - 1, 0)], w = ease(u - on);
  const go = prev.foot + (all[on].foot - prev.foot) * w, gy = prev.top + (all[on].top - prev.top) * w;
  const him = (src, cx, foot, o) => { const at = `x="${(cx - wide / 2).toFixed(1)}" y="${(foot - g.man * 0.985).toFixed(1)}" width="${wide.toFixed(1)}" height="${g.man}"`; return src.startsWith('<svg') ? `<g opacity="${o}">${src.replace('<svg', `<svg ${at}`)}</g>` : `<image href="${src}" ${at} opacity="${o}"/>`; };
  // the scale, faint, from the clear side of him; nothing to measure while he is level
  const beside = nx - x0 < wide * 2 ? nx + wide * 1.28 : g.scaleAt, scale = Math.round(view.more * 100) < 2 ? '' : [2, 4].map((k) => { const h = y((top * k) / 400); return `<path d="M${beside.toFixed(1)} ${h} H${g.right}" stroke="${RULE}" stroke-width="2"/>${text(beside - 14, h + 10, `+${(top * k) / 4}%`, small - 4, { fill: MUTE, anchor: 'end' })}`; }).join('');
  // the workouts still to come: empty places, as wide as the steps, up to the flag
  const to = home ? [] : ahead.filter((d) => d > last.at + DAY / 2 && d <= t1), a0 = all.at(-1).foot, each = to.length ? (x(to.at(-1)) - a0) / to.length : 0, room = Math.max(Math.min(each, g.widest) - 6, 3);
  const open = to.map((_, i) => `<rect x="${(a0 + (i + 1) * each - room / 2).toFixed(1)}" y="${base - slab}" width="${room.toFixed(1)}" height="${slab}" fill="none" stroke="${SLATE}" stroke-width="2.5" opacity="0.5"/>`).join('');
  const hill = all.map((s, i) => { const o = clamp(u - i, 0, 1), now = i === n - 1; if (!o) return '';
    const gap = Math.min(3, (s.to - s.from) / 6), fall = (1 - ease(o)) * -26, at = `x="${(s.from + gap / 2).toFixed(1)}" y="${s.top.toFixed(1)}" width="${(s.to - s.from - gap).toFixed(1)}"`, away = s.away ? `<path d="M${(all[i - 1].to + 12).toFixed(1)} ${(all[i - 1].top + 5).toFixed(1)} H${(s.from - 8).toFixed(1)}" stroke="${MUTE}" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 18"/>` : '';
    return `${away}<g class="step" opacity="${o.toFixed(2)}" transform="translate(0 ${fall.toFixed(1)})"><rect ${at} height="${(base - s.top).toFixed(1)}" fill="${HILL}" opacity="${now ? 0.95 : 0.55}"/><rect ${at} height="${slab * 0.45}" fill="${now ? PINK : LINE}"/></g>`; }).join('');
  const flag = `<path transform="translate(${home ? (all.at(-1).to - 6).toFixed(1) : x1} ${home ? all.at(-1).top.toFixed(1) : base}) scale(${g.man / 366})" opacity="${home ? ease((t - 2.3) / 0.4) : 1}" d="M0 0 V-104 h50 l-13 19 l13 19 h-50" stroke="${home ? INK : MUTE}" stroke-width="7" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
  // under the climb, how many workouts made it; under the empty places, what they are
  const span = nx - x0, em = small / 34, count = span > 560 * em ? `${n} workouts, a step each` : span > 340 * em ? `${n} workouts` : '', later = x1 - nx > 520 * em && to.length ? text((nx + x1) / 2, label, 'still to come', small, { fill: MUTE, anchor: 'middle' }) : '';
  return `${scale}<path d="M${g.left} ${base} H${g.right}" stroke="${SLATE}" stroke-width="4"/>${open}${hill}${flag}
  ${view.first ? '' : `<filter id="was-${g.w}"><feFlood flood-color="${SLATE}"/><feComposite in2="SourceAlpha" operator="in"/></filter><g filter="url(#was-${g.w})">${him(body.then, x0, all[0].top, span < wide * 0.95 ? 0.4 : 0.75)}</g>`}${him(body.now, view.first ? x0 : go, view.first ? all[0].top : gy, 1)}
  ${text(x0, label, 'day one', small, { fill: MUTE, anchor: 'middle' })}${span > 150 * em ? text(Math.min(nx, g.right - 60 * em), label, date(last.at), small, { anchor: 'middle' }) : ''}
  ${count && text((all[0].foot + nx) / 2, label, count, small, { anchor: 'middle' })}${later}${x1 - nx > 160 * em ? text(g.right, label, date(t1), small, { fill: MUTE, anchor: 'end' }) : ''}`;
}

/** The one number and the line under it. Under 2% is inside the noise of one more rep on one lift: no number for that. */
export function headline({ view, grown }) {
  if (view.first) return ['Day one is in', 'your climb starts here'];
  const pct = Math.round(view.more * 100);
  if (pct >= 2) return [`Lifting about ${pct}% more`, view.points.at(-1).away ? 'than on day one. Good to see you back' : 'than on day one, all your lifts together'];
  return [`${view.points.length} workouts in`, grown.length ? `${grown[0].name} is up already` : pct > -2 ? 'about level with day one' : 'just under day one'];
}
/** Letters are at most this wide, of their size: Space Grotesk 700 and Manrope 600, digits and all, measured. The page can't measure them before it draws. */
const HEAD_EM = 0.53, WORD_EM = 0.5;
const fit = (s, room, size, em) => Math.floor(Math.min(size, room / (s.length * em)));
/** Big, in the open room beside him: ahead of him, or behind him once that is the longer side, and as large as that room allows. Tall: across the top. */
function number(d, t, g) {
  const [big, under] = headline(d), o = d.view.first ? 1 : ease((t - 1.7) / 0.6);
  if (g !== SHAPES.wide) return `<g opacity="${o}">${text(g.left, 74, big, fit(big, g.right - g.left, 66, HEAD_EM), { head: true })}${text(g.left, 120, esc(under), fit(under, g.right - g.left, 32, WORD_EM), { fill: MUTE })}</g>`;
  if (d.view.first) return text(330, 196, big, 104, { head: true }) + text(334, 262, under, 42, { fill: MUTE });
  const { now } = layout(d.view, d.end, g), from = Math.max(now, g.x0 + 107) + 170, to = now - 165, ahead = g.right - from > to - g.left, room = ahead ? g.right - from : to - g.left, x = ahead ? from : to, anchor = ahead ? 'start' : 'end';
  return `<g opacity="${o}">${text(x, 176, big, fit(big, room, 88, HEAD_EM), { head: true, anchor })}${text(x, 236, esc(under), fit(under, room, 38, WORD_EM), { fill: MUTE, anchor })}</g>`;
}

/** A dumbbell as heavy as it is: a plate for every 5 lb, day one's in slate and what came on since in pink. */
function dumbbell(cx, cy, from, to, o, per, k = 1) {
  const side = (dir) => Array.from({ length: Math.ceil(to / 5) }, (_, i) => { const a = i * 5, z = Math.min(a + 5, to), cut = clamp(from, a, z), bar = (p, q, fill, op) => { const l = 27 + p * per + 1, w = (q - p) * per - 2; return w > 0.5 ? `<rect x="${(dir > 0 ? l : -l - w).toFixed(1)}" y="-37" width="${w.toFixed(1)}" height="74" rx="2.5" fill="${fill}" opacity="${op}"/>` : ''; }; return bar(a, cut, PLATE, 1) + bar(cut, z, PINK, o); }).join('');
  return `<g transform="translate(${cx.toFixed(1)} ${cy}) scale(${k})"><rect x="-30" y="-7" width="60" height="14" rx="3" fill="${BAR}"/>${side(1)}${side(-1)}</g>`;
}
/** Reps as strokes, the same way. */
const strokes = (x, cy, from, to, o, k = 1) => Array.from({ length: Math.min(to, 30) }, (_, i) => `<rect x="${(x + i * Math.min(11, 190 / to) * k).toFixed(1)}" y="${cy - 30 * k}" width="${Math.min(6, 110 / to) * k}" height="${60 * k}" rx="${3 * k}" fill="${i < from ? PLATE : PINK}" opacity="${i < from ? 1 : o}"/>`).join('');

/** What grew most, day one to today: { name, unit, from, to }, three at most; to is null on a first day. */
function lifts(list, t, g) {
  if (!list.length) return '';
  const wide = g === SHAPES.wide, lb = list.filter((l) => l.unit === 'lb').map((l) => l.to ?? l.from), per = Math.min(2.4, 76 / Math.max(...lb, 1)), first = list[0].to === null;
  const num = (l, x, y, size, anchor = 'start') => text(x, y, `${l.from}${l.to === null ? '' : `<tspan fill="${MUTE}" dx="10">→</tspan><tspan dx="10">${l.to}</tspan>`}<tspan font-size="${size * 0.6}" fill="${MUTE}" font-family="Manrope" font-weight="600" dx="9">${l.unit}</tspan>`, size, { head: true, anchor });
  const long = (l, size) => size * (`${l.from}${l.to ?? ''}`.length * 0.6 + (l.to === null ? 0 : 0.85) + l.unit.length * 0.36) + 29; // a lift's numbers, px at most
  const show = (l, i) => ease((t - 2.4 - i * 0.25) / 0.5).toFixed(2);
  if (wide) {
    const lead = (first ? ['Where', 'you start'] : ['Up the most', 'since day one']).map((s, i) => text(53, 862 + i * 36, s, 30, { fill: MUTE })).join('');
    return lead + list.map((l, i) => { const x = 290 + i * 530, to = l.to ?? l.from, room = Math.max(l.unit === 'lb' ? 60 + 2 * Math.max(...lb) * per : Math.min(to * 11, 190), 130), start = x + room + 26, space = (i < 2 ? x + 510 : g.right) - start;
      return `${text(x, 808, esc(l.name), 36)}${l.unit === 'lb' ? dumbbell(x + 30 + to * per, 868, l.from, to, show(l, i), per) : strokes(x, 868, l.from, to, show(l, i))}${num(l, start, 888, Math.floor(Math.min(54, (54 * space) / long(l, 54))))}`; }).join('');
  }
  const k = 0.8, at = g.left + 192, short = (s) => s.replace('Single-leg', 'One-leg'), y0 = g.base + 100;
  return text(g.left, y0, first ? 'Where you start' : 'Up the most since day one', g.small, { fill: MUTE }) + list.map((l, i) => { const cy = y0 + 62 + i * 82, to = l.to ?? l.from;
    return `${l.unit === 'lb' ? dumbbell(g.left + (30 + to * per) * k, cy, l.from, to, show(l, i), per, k) : strokes(g.left, cy, l.from, to, show(l, i), k)}${text(at, cy + 11, esc(short(l.name)), fit(short(l.name), g.right - long(l, 46) - 16 - at, 31, WORD_EM))}${num(l, g.right, cy + 15, 46, 'end')}`; }).join('');
}

/** @typedef {{view: object, end: number, name: string, grown: {name: string, unit: string, from: number, to: number|null}[], ahead?: number[], next: {day: string, focus: string}|null, body: {then: string, now: string}}} Finish */

/** The drawing alone, for the app. @param {Finish} d @param {'wide'|'tall'} shape @param {number} [t] seconds since the page came up; left out: everything in place */
export function climbSvg(d, shape, t = 99) {
  const g = SHAPES[shape], tall = shape === 'tall' && d.grown.length < 3 ? g.h - (3 - d.grown.length) * 82 - (d.grown.length ? 0 : 60) : g.h;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${g.w} ${tall}" class="finish-scene" data-shape="${shape}" role="img" aria-label="${esc(sayAll(d))}">${climb(d, t, g)}${number(d, t, g)}${lifts(d.grown, t, g)}</svg>`;
}
/** All of it in words, for a screen reader. */
export function sayAll(d) {
  const [big, under] = headline(d), n = d.view.points.length;
  return `${big}, ${under}. ${n} workout${n === 1 ? '' : 's'}. ${d.grown.map((l) => `${l.name} ${l.from}${l.to === null ? '' : ` to ${l.to}`} ${l.unit}`).join(', ')}`.replace(/\. $/, '.');
}

const mic = (t) => `<g transform="translate(95 1008)"><circle r="${(46 + 5 * Math.sin(t * 3)).toFixed(1)}" fill="${CYAN}" opacity="0.2"/><g role="img" aria-label="microphone" stroke="#040a16" stroke-width="5" fill="none" stroke-linecap="round"><circle r="38" fill="${CYAN}" stroke="none"/><rect x="-8" y="-21" width="16" height="27" rx="8" fill="#040a16" stroke="none"/><path d="M-15 0 C-15 18 15 18 15 0 M0 14 L0 22"/></g></g>`;

/** The whole wide page as one picture, for the TV. @param {Finish} d @param {number} [t] */
export function finishScene(d, t = 99) {
  const g = SHAPES.wide;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" class="finish-scene"><rect width="1920" height="1080" fill="#040a16"/>
  <path d="M57 74 l9 9 l17 -20" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${text(99, 86, esc(d.name), 38)}
  ${climb(d, t, g)}${number(d, t, g)}${lifts(d.grown, t, g)}
  <path d="M53 934 H1866" stroke="${RULE}" stroke-width="2"/>${mic(t === 99 ? 0 : t)}${text(160, 1030, 'How hard was it, 1 to 10?', 60, { head: true })}
  ${Array.from({ length: 10 }, (_, i) => `<rect x="${920 + i * 34}" y="${1030 - (14 + i * 6.4)}" width="24" height="${14 + i * 6.4}" rx="5" fill="#1d6a7c"/>`).join('')}
  ${d.next ? text(1866, 984, esc(d.next.day), 32, { fill: CYAN, anchor: 'end' }) + text(1866, 1032, esc(d.next.focus), 42, { head: true, anchor: 'end' }) : ''}</svg>`;
}
