/**
 * The finish page, wide, as one drawing: day one's lifter where the climb starts and today's lifter on top of it, time across
 * and progress up; under it today's lifts, then the question and what comes next. The TV pictures and the app draw it from here.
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

const X0 = 190, X1 = 1800, BASE = 688, RISE = 304, TALL = 366, WIDE = (TALL * 440) / 900;

/** Where things stand, worked out once so a test can hold them apart. */
export function layout(view, end) {
  const pts = view.points, t0 = pts[0].at, t1 = Math.max(end, pts.at(-1).at), top = topOf(view.more);
  const x = (t) => X0 + ((t - t0) / (t1 - t0)) * (X1 - X0), y = (more) => BASE - clamp((more * 100) / top, -0.12, 1) * RISE;
  return { top, x, y, then: X0, now: view.first ? X0 : x(pts.at(-1).at), t1 };
}

/** The climb and the two of him. t: seconds since the page came up. */
function climb({ view, end, body, ahead = [] }, t) {
  const { top, x, y, now: nx, t1 } = layout(view, end), pts = view.points, last = pts.at(-1), u = ease((t - 0.5) / 1.6), at = pts.map((p) => [x(p.at), y(p.more)]);
  // he walks up as the line is drawn: how far along it is
  const go = X0 + (nx - X0) * u, k = Math.max(1, at.findIndex(([px]) => px >= go)), [a, b] = [at[k - 1] ?? at[0], at[k] ?? at.at(-1)], part = b[0] === a[0] ? 1 : clamp((go - a[0]) / (b[0] - a[0]), 0, 1), gy = a[1] + (b[1] - a[1]) * part;
  const seen = pts.length > 1 ? [...at.slice(0, k), [go, gy]] : at, runs = [];
  seen.slice(1).forEach((p, i) => { const away = pts[i + 1]?.away, d = ` L${p[0].toFixed(1)} ${p[1].toFixed(1)}`; if (runs.at(-1)?.away === away) runs.at(-1).d += d; else runs.push({ away, d: `M${seen[i][0].toFixed(1)} ${seen[i][1].toFixed(1)}${d}` }); });
  const home = !view.first && nx > X1 - 130, ledge = 58; // level ground under both feet, and the climb ends there: nothing is drawn he hasn't lifted
  const near = nx - X0 < WIDE * 0.95, him = (src, cx, foot, o) => `<image href="${src}" x="${(cx - WIDE / 2).toFixed(1)}" y="${(foot - TALL * 0.985).toFixed(1)}" width="${WIDE}" height="${TALL}" opacity="${o}"/>`;
  // the scale, faint, from the clear side of him; nothing to measure on the first day
  const from = nx < 560 ? nx + 230 : 416, steps = view.first ? '' : [2, 4].map((n) => { const h = BASE - (RISE * n) / 4; return `<path d="M${from} ${h} H1866" stroke="${RULE}" stroke-width="2"/>${text(from - 16, h + 10, `+${(top * n) / 4}%`, 30, { fill: MUTE, anchor: 'end' })}`; }).join('');
  // the workouts still to come: empty places, up to the flag
  const open = ahead.filter((d) => d > last.at && d <= t1).map((d) => `<circle cx="${x(d).toFixed(1)}" cy="${BASE + 21}" r="7.5" fill="none" stroke="${SLATE}" stroke-width="3" opacity="0.6"/>`).join('');
  const hill = seen.length > 1 ? `<path d="M${seen[0][0]} ${BASE} ${seen.map((p) => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')} h${ledge} V${BASE} Z" fill="${HILL}" opacity="0.5"/>${runs.map((r, i) => `<path d="${r.d}${i === runs.length - 1 && !r.away ? ` h${ledge}` : ''}" fill="none" stroke="${r.away ? MUTE : LINE}" stroke-width="${r.away ? 7 : 11}" stroke-linecap="round" stroke-linejoin="round" ${r.away ? 'stroke-dasharray="1 18"' : ''}/>`).join('')}` : '';
  const marks = pts.map((p, i) => `<rect x="${(at[i][0] - 9).toFixed(1)}" y="${BASE + 12}" width="18" height="18" rx="9" fill="${i === pts.length - 1 ? PINK : SLATE}" opacity="${at[i][0] <= go + 1 || view.first ? 1 : 0.25}"/>`).join('');
  const flag = `<path transform="translate(${home ? (nx + ledge).toFixed(1) : X1} ${home ? gy : BASE + 30})" d="M0 0 V-104 h50 l-13 19 l13 19 h-50" stroke="${MUTE}" stroke-width="7" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
  return `${steps}<rect x="53" y="${BASE}" width="1813" height="42" fill="${GROUND}"/><path d="M53 ${BASE} H1866" stroke="${SLATE}" stroke-width="4"/>${open}${marks}${hill}${flag}
  ${view.first ? '' : him(body.then, X0, BASE, near ? 0.32 : 0.8)}${him(body.now, view.first ? X0 : go, view.first ? BASE : gy, 1)}
  ${text(X0, BASE + 78, 'day one', 34, { fill: MUTE, anchor: 'middle' })}${view.first ? '' : nx > X0 + 150 ? text(nx, BASE + 78, date(last.at), 34, { anchor: 'middle' }) : ''}${nx < 1640 ? text(1866, BASE + 78, date(t1), 34, { fill: MUTE, anchor: 'end' }) : ''}`;
}

/** The one number, big, in the open room beside him: ahead of him, or behind him once the way ahead is short. */
function number({ view, end }, t) {
  if (view.first) return text(330, 196, 'Day one is in', 104, { head: true }) + text(334, 262, 'your climb starts here', 42, { fill: MUTE });
  const { now } = layout(view, end), left = now < 980, x = left ? Math.max(now, X0 + WIDE * 0.6) + 170 : now - 165, anchor = left ? 'start' : 'end', pct = Math.round(view.more * 100), o = ease((t - 1.7) / 0.6);
  // under 2% is inside the noise of one more rep on one lift: no number for that
  const big = pct >= 2 ? `Lifting about ${pct}% more` : pct > -2 ? 'Level with day one' : 'Just under day one';
  return `<g opacity="${o}">${text(x, 176, big, 88, { head: true, anchor })}${pct >= 2 ? text(x, 236, view.points.at(-1).away ? 'than on day one. Good to see you back' : 'than on day one, weight and reps together', 38, { fill: MUTE, anchor }) : ''}</g>`;
}

/** A lift's name in its column: one line, or two smaller ones. */
function name(x, full) {
  const s = full.replace(/ \(.*\)$/, '').replace(/\bdumbbell /i, '').replace(/^./, (c) => c.toUpperCase());
  if (s.length <= 18) return text(x, 832, esc(s), 34);
  const words = s.split(' '), cut = words.findIndex((_, i) => words.slice(0, i + 1).join(' ').length > s.length / 2 - 2) + 1;
  return text(x, 806, esc(words.slice(0, cut).join(' ')), 28) + text(x, 838, esc(words.slice(cut).join(' ')), 28);
}

/** Today's lifts: { name, weight, reps, unit, up }, five at most, the ones that went up first in line. */
function lifts(list, t) {
  const show = list.length > 5 ? [...list].sort((a, b) => !!b.up - !!a.up).slice(0, 5) : list, w = 1813 / Math.max(show.length, 4);
  return show.map((l, i) => { const x = 53 + i * w, o = ease((t - 2 - i * 0.12) / 0.4), num = l.weight ? `${l.weight}<tspan font-size="30" fill="${MUTE}" font-family="Manrope" font-weight="600" dx="6">lb ×</tspan><tspan dx="9">${l.reps}</tspan>` : `${l.reps}<tspan font-size="30" fill="${MUTE}" font-family="Manrope" font-weight="600" dx="6">reps</tspan>`;
    return `<g opacity="${o}">${name(x, l.name)}${text(x, 896, num + (l.up ? `<tspan dx="14" font-size="34" fill="${PINK}">${esc(l.up)}</tspan>` : ''), 50, { head: true })}</g>`; }).join('');
}

const mic = (t) => `<g transform="translate(95 1008)"><circle r="${(46 + 5 * Math.sin(t * 3)).toFixed(1)}" fill="${CYAN}" opacity="0.2"/><g role="img" aria-label="microphone" stroke="#040a16" stroke-width="5" fill="none" stroke-linecap="round"><circle r="38" fill="${CYAN}" stroke="none"/><rect x="-8" y="-21" width="16" height="27" rx="8" fill="#040a16" stroke="none"/><path d="M-15 0 C-15 18 15 18 15 0 M0 14 L0 22"/></g></g>`;

/**
 * @param {{view: object, end: number, name: string, lifts: object[], ahead?: number[], next: {day: string, focus: string}|null, body: {then: string, now: string}}} d
 * @param {number} [t] seconds since the page came up; left out: everything in place
 */
export function finishScene(d, t = 99) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" class="finish-scene"><rect width="1920" height="1080" fill="#040a16"/>
  <path d="M57 74 l9 9 l17 -20" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${text(99, 86, esc(d.name), 38)}
  ${climb(d, t)}${number(d, t)}${lifts(d.lifts, t)}
  <path d="M53 934 H1866" stroke="${RULE}" stroke-width="2"/>${mic(t === 99 ? 0 : t)}${text(160, 1030, 'How hard was it, 1 to 10?', 60, { head: true })}
  ${Array.from({ length: 10 }, (_, i) => `<rect x="${920 + i * 34}" y="${1030 - (14 + i * 6.4)}" width="24" height="${14 + i * 6.4}" rx="5" fill="#1d6a7c"/>`).join('')}
  ${d.next ? text(1866, 984, esc(d.next.day), 32, { fill: CYAN, anchor: 'end' }) + text(1866, 1032, esc(d.next.focus), 42, { head: true, anchor: 'end' }) : ''}</svg>`;
}
