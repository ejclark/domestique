/**
 * Plain dial layouts, to settle how power, heart rate and cadence are laid
 * out before any styling goes back on. Eric's bar (Dec 18): a rider new to
 * the app, looking for a few seconds, can work out what each number is and
 * which scale it belongs to. (Reading a value you already know mid-ride is
 * the Lab's glance test, glance.ts.)
 *
 *   dial    today's dial, plain: power's thick arc outside, heart rate's thin
 *           arc inside it, power's number in the middle, heart rate's under
 *           the arcs' left ends, cadence under the right
 *   onarc   each value with its own arc: power's number inside power's arc,
 *           heart rate's number and name on top of its arc, outside
 *   split   two gauges side by side, each with its name and number inside
 *   bars    three rows, each a name, a number and a bar
 *   trace   Eric's idea (Dec 18): the live numbers in a row on their own,
 *           each in its line's colour; under them the Trends lines run up
 *           to a now line and the workout's targets come in from the right
 *
 * Each layout returns its SVG and a spec of where every value, label and
 * graphic sits (viewBox units), so mappingChecks can test the layout's
 * geometry the way a new rider reads it: is each number named, is it nearer
 * its own graphic than any other, and if graphics enclose it, are they
 * all its own? The pure parts are tested; layouts-page.js runs
 * the gallery and the meaning test.
 */

/** viewBox of every layout. */
export const W = 400;
export const H = 300;
/** CSS px per viewBox unit on a Pixel 7a (412 px, 12 px margins each side). */
export const PX_PER_UNIT = 388 / W;
/** Smallest readable sizes at 75 cm (tools/audit spec): primary and label. */
export const MIN_PX = { power: 32.1, hr: 32.1, rpm: 25.7, label: 15 };

/** How far a number with no scale of its own stands from the others' (units). */
export const CLEAR = 24;

export const METRICS = { power: 'Power', hr: 'Heart rate', rpm: 'Cadence' };

const C = { text: '#dbe4f2', muted: '#8a9abb', track: '#1f2b45', fill: '#c8d3e6', ok: '#a8d936' };

/**
 * A point on a circle, angle in degrees clockwise from the top.
 * */
export function polar(cx, cy, r, deg): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
}

/** SVG arc path from one angle to a later one. */
export function arcPath(cx, cy, r, a0, a1) {
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

/** Where a value sits on a scale, 0 to 1, clamped. */
export const share = (v, [lo, hi]: number[]) => Math.min(1, Math.max(0, (v - lo) / (hi - lo)));

/**
 * The box a line of text takes: digits 0.58 em, letters 0.62 em (measured
 * for Space Grotesk in the persona audit), cap height 0.72 em.
 */
export function textBox(x, y, size, text, anchor = 'start') {
  const w = [...String(text)].reduce((s, ch) => s + (/\d/.test(ch) ? 0.58 : ch === ' ' ? 0.3 : 0.62), 0) * size;
  const h = 0.72 * size;
  const left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  return { x: left, y: y - h, w, h };
}

/** A layout being drawn: its SVG parts and its spec. */
function sheet() {
  const parts = [];
  const spec = { values: [], labels: [], graphics: [] };
  return {
    parts, spec,
    text(role, m, x, y, size, text, { anchor = 'start', weight = 600, color = C.text }: { anchor?: string; weight?: number; color?: any } = {}) {
      const box = textBox(x, y, size, text, anchor);
      (role === 'value' ? spec.values : spec.labels).push({ m, size, text: String(text), color, ...box });
      parts.push(`<text data-m="${m}" data-role="${role}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${text}</text>`);
    },
    arc(m, cx, cy, r, a0, a1, sw, f, band?) {
      spec.graphics.push({ m, kind: 'arc', cx, cy, r, a0, a1, sw });
      parts.push(`<path data-m="${m}" data-role="graphic" d="${arcPath(cx, cy, r, a0, a1)}" stroke="${C.track}" stroke-width="${sw}" fill="none"/>`);
      if (band) parts.push(`<path d="${arcPath(cx, cy, r, a0 + (a1 - a0) * band[0], a0 + (a1 - a0) * band[1])}" stroke="${C.ok}" stroke-opacity="0.45" stroke-width="${sw}" fill="none"/>`);
      if (f > 0.005) parts.push(`<path d="${arcPath(cx, cy, r, a0, a0 + (a1 - a0) * f)}" stroke="${C.fill}" stroke-width="${Math.max(3, sw * 0.6)}" fill="none"/>`);
    },
    bar(m, x, y, w, h, f, band) {
      spec.graphics.push({ m, kind: 'rect', x, y, w, h });
      parts.push(`<rect data-m="${m}" data-role="graphic" x="${x}" y="${y}" width="${w}" height="${h}" fill="${C.track}"/>`);
      if (band) parts.push(`<rect x="${(x + w * band[0]).toFixed(1)}" y="${y}" width="${(w * (band[1] - band[0])).toFixed(1)}" height="${h}" fill="${C.ok}" fill-opacity="0.45"/>`);
      parts.push(`<rect x="${x}" y="${y + h * 0.25}" width="${(w * f).toFixed(1)}" height="${h * 0.5}" fill="${C.fill}"/>`);
    },
    line(m, pts, color) {
      spec.graphics.push({ m, kind: 'line', pts, color });
      parts.push(`<polyline data-m="${m}" data-role="graphic" points="${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}" stroke="${color}" stroke-width="3" fill="none" stroke-linejoin="round"/>`);
    },
    raw(svg) {
      parts.push(svg);
    },
    tick(cx, cy, r, deg, v) {
      const [x, y] = polar(cx, cy, r, deg);
      parts.push(`<text x="${x.toFixed(1)}" y="${(y + 6).toFixed(1)}" font-size="16" fill="${C.muted}" text-anchor="middle">${v}</text>`);
    },
  };
}

/** Wrap a sheet as the layout's result. */
function done(s) {
  return { svg: `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="'Space Grotesk', system-ui, sans-serif">${s.parts.join('')}</svg>`, spec: s.spec };
}

/** The scales each layout draws on, from the rider's FTP and max heart rate. */
export function scales(d) {
  return { power: [0, Math.round(d.ftp * 1.6)], hr: [Math.round(d.maxHr * 0.5), d.maxHr], rpm: [40, 120] };
}

/** Target band as shares of the power scale. */
const bandOf = (d, sc) => d.target && [share(d.target[0], sc.power), share(d.target[1], sc.power)];

/** Today's dial, plain. */
function dial(d) {
  const s = sheet();
  const sc = scales(d);
  const [cx, cy] = [200, 168];
  s.arc('power', cx, cy, 128, -105, 105, 20, share(d.power, sc.power), bandOf(d, sc));
  s.arc('hr', cx, cy, 100, -105, 105, 7, share(d.hr, sc.hr));
  for (const [f, v] of [[0.25, Math.round(sc.power[1] * 0.25)], [0.5, Math.round(sc.power[1] * 0.5)], [0.75, Math.round(sc.power[1] * 0.75)]]) s.tick(cx, cy, 150, -105 + 210 * f, v);
  for (const f of [0.3, 0.7]) s.tick(cx, cy, 82, -105 + 210 * f, Math.round(sc.hr[0] + (sc.hr[1] - sc.hr[0]) * f));
  s.text('value', 'power', cx, 196, 72, d.power, { anchor: 'middle', weight: 700 });
  s.text('label', 'power', cx, 220, 15, 'WATTS', { anchor: 'middle', color: C.muted });
  const [lx, ly] = polar(cx, cy, 100, -105);
  s.text('value', 'hr', lx, ly + 40, 34, d.hr, { anchor: 'middle', weight: 700 });
  s.text('label', 'hr', lx, ly + 58, 15, 'bpm', { anchor: 'middle', color: C.muted });
  const [rx] = polar(cx, cy, 100, 105);
  s.text('value', 'rpm', rx, ly + 40, 34, d.rpm, { anchor: 'middle', weight: 700 });
  s.text('label', 'rpm', rx, ly + 58, 15, 'rpm', { anchor: 'middle', color: C.muted });
  return done(s);
}

/** Each value with its own arc: power inside its arc, heart rate on top of its own. */
function onarc(d) {
  const s = sheet();
  const sc = scales(d);
  const [cx, cy] = [200, 186];
  s.arc('power', cx, cy, 96, -105, 105, 20, share(d.power, sc.power), bandOf(d, sc));
  s.arc('hr', cx, cy, 124, -105, 105, 8, share(d.hr, sc.hr));
  s.text('label', 'power', cx, 140, 15, 'POWER', { anchor: 'middle', color: C.muted });
  s.text('value', 'power', cx, 205, 64, d.power, { anchor: 'middle', weight: 700 });
  s.text('label', 'power', cx, 228, 15, 'WATTS', { anchor: 'middle', color: C.muted });
  s.text('label', 'hr', 132, 44, 15, 'HEART RATE', { anchor: 'end', color: C.muted });
  s.text('value', 'hr', 140, 46, 34, d.hr, { weight: 700 });
  s.text('label', 'hr', 140 + textBox(0, 0, 34, d.hr).w + 6, 44, 15, 'bpm', { color: C.muted });
  s.text('label', 'rpm', 152, 290, 15, 'CADENCE', { anchor: 'end', color: C.muted });
  s.text('value', 'rpm', 160, 292, 30, d.rpm, { weight: 700 });
  s.text('label', 'rpm', 160 + textBox(0, 0, 30, d.rpm).w + 6, 290, 15, 'rpm', { color: C.muted });
  return done(s);
}

/** Two gauges side by side, cadence as a row under them. */
function split(d) {
  const s = sheet();
  const sc = scales(d);
  for (const [m, cx, unit] of [['power', 102, 'WATTS'], ['hr', 298, 'bpm']]) {
    const cy = 128;
    s.arc(m, cx, cy, 82, -115, 115, 14, share(d[m], sc[m]), m === 'power' ? bandOf(d, sc) : null);
    s.text('label', m, cx, cy - 34, 15, m === 'power' ? 'POWER' : 'HEART RATE', { anchor: 'middle', color: C.muted });
    s.text('value', m, cx, cy + 20, 48, d[m], { anchor: 'middle', weight: 700 });
    s.text('label', m, cx, cy + 44, 15, unit, { anchor: 'middle', color: C.muted });
  }
  s.text('label', 'rpm', 16, 222, 15, 'CADENCE', { color: C.muted });
  s.text('value', 'rpm', 16, 258, 36, d.rpm, { weight: 700 });
  s.text('label', 'rpm', 16 + textBox(0, 0, 36, d.rpm).w + 6, 258, 15, 'rpm', { color: C.muted });
  s.bar('rpm', 16, 268, 368, 18, share(d.rpm, sc.rpm), [share(85, sc.rpm), share(95, sc.rpm)]);
  return done(s);
}

/** Three rows: name over number, its bar right under both. */
function bars(d) {
  const s = sheet();
  const sc = scales(d);
  const rows: [string, string, string, number, number][] = [['power', 'POWER', 'W', 58, 22], ['hr', 'HEART RATE', 'bpm', 44, 18], ['rpm', 'CADENCE', 'rpm', 40, 18]];
  let y = 0;
  for (const [m, name, unit, size, bh] of rows) {
    const base = y + 24 + size * 0.72;
    s.text('label', m, 16, y + 18, 15, name, { color: C.muted });
    s.text('value', m, 16, base, size, d[m], { weight: 700 });
    s.text('label', m, 16 + textBox(0, 0, size, d[m]).w + 6, base, 15, unit, { color: C.muted });
    const band = m === 'power' ? bandOf(d, sc) : m === 'rpm' ? [share(85, sc.rpm), share(95, sc.rpm)] : null;
    s.bar(m, 16, base + 10, 368, bh, share(d[m], sc[m]), band);
    y = base + 10 + bh + 12;
  }
  return done(s);
}

/** Trends' two line colours: heart rate red, power amber (chart.ts). */
const LINE = { power: '#a78bfa', hr: '#ff4d6d' };

/**
 * The workout around now for the trace layout: the warm-up behind, the
 * current interval (started 25 s ago, 35 s to go), a rest, the next one.
 * Seconds from now, power targets in watts.
 */
function planAround(d) {
  const t = d.target ?? [Math.round(d.ftp * 0.95), Math.round(d.ftp * 1.05)];
  const easy = [Math.round(d.ftp * 0.5), Math.round(d.ftp * 0.6)];
  return [
    { from: -200, to: -25, band: easy },
    { from: -25, to: 35, band: t },
    { from: 35, to: 95, band: easy },
    { from: 95, to: 200, band: t },
  ];
}

/** Where the plan wanted power at a moment, the band's middle. */
const planAt = (plan, s) => {
  const step = plan.find((p) => s >= p.from && s < p.to) ?? plan[0];
  return (step.band[0] + step.band[1]) / 2;
};

/**
 * The trace: the last 90 s of power and heart rate on the left, each on its
 * own scale and in its own colour, as on Trends; the workout's targets come
 * in from the right to a now line. The live numbers stand apart in a row
 * above, each in its line's colour, so the chart carries the trend and the
 * plan and the numbers are only ever now (Eric, Dec 18).
 */
function trace(d) {
  const s = sheet();
  const sc = scales(d);
  const cols: [string, string, string, number, number][] = [['power', 'POWER', 'W', 46, 12], ['hr', 'HEART RATE', 'bpm', 40, 146], ['rpm', 'CADENCE', 'rpm', 36, 282]];
  for (const [m, name, unit, size, x] of cols) {
    const color = LINE[m] ?? C.text;
    s.text('label', m, x, 22, 15, name, { color: LINE[m] ?? C.muted });
    s.text('value', m, x, 72, size, d[m], { weight: 700, color });
    s.text('label', m, x + textBox(0, 0, size, d[m]).w + 5, 72, 15, unit, { color: C.muted });
  }
  const [x0, x1, now, top, bot] = [12, 388, 236, 104, 270];
  const PAST = 90;
  const xAt = (sec) => (sec <= 0 ? now + (sec / PAST) * (now - x0) : now + (sec / 60) * (x1 - now));
  const yAt = (v, [lo, hi]: number[]) => bot - share(v, [lo, hi]) * (bot - top);
  const plan = planAround(d);
  s.raw(`<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${bot - top}" fill="${C.track}" fill-opacity="0.35"/>`);
  for (const p of plan) {
    const a = Math.max(x0, xAt(p.from));
    const b = Math.min(x1, xAt(p.to));
    if (b <= a) continue;
    const yt = yAt(p.band[1], sc.power);
    const h = Math.max(6, yAt(p.band[0], sc.power) - yt);
    s.raw(`<rect x="${a.toFixed(1)}" y="${yt.toFixed(1)}" width="${(b - a).toFixed(1)}" height="${h.toFixed(1)}" fill="${C.ok}" fill-opacity="${p.to <= 0 ? 0.18 : 0.4}"/>`);
  }
  s.raw(`<line x1="${now}" y1="${top - 4}" x2="${now}" y2="${bot + 4}" stroke="${C.text}" stroke-width="2" stroke-dasharray="4 4"/><text x="${now}" y="${bot + 22}" font-size="15" fill="${C.muted}" text-anchor="middle">now</text>`);
  s.raw(`<text x="${x0}" y="${bot + 22}" font-size="15" fill="${C.muted}">90 s ago</text><text x="${x1}" y="${bot + 22}" font-size="15" fill="${C.muted}" text-anchor="end">next 60 s</text>`);
  // Past power wobbles around the plan and ends at the live reading; heart
  // rate lags behind effort and ends at its reading.
  const pw = [];
  const hr = [];
  for (let sec = -PAST; sec <= 0; sec += 2) {
    const wob = Math.sin(sec * 0.7 + d.power) * 9 + Math.sin(sec * 0.23) * 6;
    const k = Math.min(1, (sec + PAST) / PAST);
    pw.push([xAt(sec), yAt(sec === 0 ? d.power : planAt(plan, sec) + wob, sc.power)]);
    hr.push([xAt(sec), yAt(sec === 0 ? d.hr : d.hr - 22 * (1 - k) ** 1.6 + Math.sin(sec * 0.3) * 1.5, sc.hr)]);
  }
  s.line('power', pw, LINE.power);
  s.line('hr', hr, LINE.hr);
  return done(s);
}

/** The candidates, in the order the gallery shows them. */
export const LAYOUTS = [
  { id: 'dial', name: "Today's dial", note: 'Power outside, heart rate inside, numbers under the ends', draw: dial },
  { id: 'onarc', name: 'Value on its arc', note: "Each number sits with its own arc and says what it is", draw: onarc },
  { id: 'split', name: 'Split gauges', note: 'A gauge each for power and heart rate, cadence under them', draw: split },
  { id: 'bars', name: 'Stacked bars', note: 'A row each: name, number, bar', draw: bars },
  { id: 'trace', name: 'Trace and plan', note: "Now's numbers in a row on top; under them your last 90 s of power and heart rate, as on Trends, meet the workout's targets coming in from the right", draw: trace },
];

/** Shortest distance between two boxes, 0 when they touch or overlap. */
export function boxGap(a, b) {
  const dx = Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w));
  const dy = Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h));
  return Math.hypot(dx, dy);
}

/** Shortest distance from a box to a graphic's edge (arcs sampled along their length). */
export function graphicGap(box, g) {
  if (g.kind === 'rect') return boxGap(box, g);
  if (g.kind === 'line') return Math.max(0, Math.min(...g.pts.map(([x, y]) => boxGap(box, { x, y, w: 0, h: 0 }))) - 1.5);
  let best = Infinity;
  for (let i = 0; i <= 60; i++) {
    const [x, y] = polar(g.cx, g.cy, g.r, g.a0 + ((g.a1 - g.a0) * i) / 60);
    best = Math.min(best, boxGap(box, { x, y, w: 0, h: 0 }));
  }
  return Math.max(0, best - g.sw / 2);
}

/** Whether an arc encloses a point: inside its circle and above its lower end. */
export function encloses(g, [x, y]: number[]) {
  if (g.kind !== 'arc') return false;
  const lowest = Math.max(polar(g.cx, g.cy, g.r, g.a0)[1], polar(g.cx, g.cy, g.r, g.a1)[1]);
  return Math.hypot(x - g.cx, y - g.cy) < g.r - g.sw / 2 && y <= lowest;
}

/**
 * A new rider's reading of a layout, as geometry. For each metric:
 *   named   its name or unit sits within half the number's size of it
 *   owned   if graphics enclose the number, every one is its own (a
 *           rival's arc around it reads as its scale, as fresh-eyes
 *           readers showed on the value-on-its-arc layout);
 *           otherwise its own graphic is the nearest, and every other is
 *           at least 1.5 times as far (plus 4 units), or it shares a
 *           colour with its own line and no other; a number with no
 *           scale of its own stands CLEAR of the others'
 *   size    the number is big enough to read at 75 cm
 * */
export function mappingChecks(spec: {values: Loose[], labels: Loose[], graphics: Loose[]}, pxPerUnit: number = PX_PER_UNIT): {m: string, named: boolean, owned: boolean, size: boolean, why: string}[] {
  return spec.values.map((v) => {
    const why = [];
    const labels = spec.labels.filter((l) => l.m === v.m);
    const named = labels.some((l) => boxGap(v, l) <= Math.max(8, v.size * 0.5));
    if (!named) why.push('no name or unit beside it');
    const centre = [v.x + v.w / 2, v.y + v.h / 2];
    const around = spec.graphics.filter((g) => encloses(g, centre)).sort((a, b) => a.r - b.r);
    let owned;
    if (around.length) {
      const rival = around.find((g) => g.m !== v.m);
      owned = !rival;
      if (!owned) why.push(`sits inside the ${METRICS[rival.m].toLowerCase()} arc`);
    } else {
      const own = spec.graphics.filter((g) => g.m === v.m).map((g) => graphicGap(v, g));
      const other = spec.graphics.filter((g) => g.m !== v.m).map((g) => graphicGap(v, g));
      const near = own.length ? Math.min(...own) : Infinity;
      const rival = other.length ? Math.min(...other) : Infinity;
      // A number with no scale of its own must stand clear of the others'.
      owned = own.length ? rival >= near * 1.5 + 4 : rival >= CLEAR;
      // Or it shares a colour with its own line and no one else's.
      const same = spec.graphics.filter((g) => g.color && g.color === v.color);
      if (!owned && same.length && same.every((g) => g.m === v.m)) owned = true;
      if (!owned) why.push(own.length ? `its own scale is ${Math.round(near)} away, another's ${Math.round(rival)}` : `another's scale is ${Math.round(rival)} away`);
    }
    const size = v.size * pxPerUnit >= MIN_PX[v.m];
    if (!size) why.push(`${Math.round(v.size * pxPerUnit)} px, needs ${MIN_PX[v.m]}`);
    return { m: v.m, named, owned, size, why: why.join('; ') };
  });
}

/**
 * Values for one look: power, heart rate and cadence far enough apart that
 * picking one for another is a mix-up, not a near miss.
 */
export function sampleRide(rand: () => number = Math.random, ftp = 200, maxHr = 190) {
  const pick = (lo, hi) => Math.round(lo + rand() * (hi - lo));
  let power;
  let hr;
  for (let i = 0; i < 50; i++) {
    power = pick(90, 300);
    hr = pick(100, 182);
    if (Math.abs(power - hr) >= 25) break;
  }
  if (Math.abs(power - hr) < 25) power = hr > 150 ? hr - 40 : hr + 40;
  const rpm = pick(62, 104);
  const lo = Math.round((power * 0.92) / 5) * 5;
  return { ftp, maxHr, power, hr, rpm, target: [lo, lo + 20] };
}

/**
 * The meaning test's questions for one layout: tap each number, then the
 * scale for heart rate and for power. Cadence has a scale only where the
 * layout draws one.
 * */
export function questions(spec: {graphics: Loose[]}): {ask: string, m: string, role: 'value'|'graphic'}[] {
  const out: {ask: string, m: string, role: 'value'|'graphic'}[] = [
    { ask: 'Tap the power number', m: 'power', role: 'value' },
    { ask: 'Tap the heart rate number', m: 'hr', role: 'value' },
    { ask: 'Tap the cadence number', m: 'rpm', role: 'value' },
    { ask: "Tap heart rate's scale or line", m: 'hr', role: 'graphic' },
    { ask: "Tap power's scale or line", m: 'power', role: 'graphic' },
  ];
  return out.filter((q) => q.role === 'value' || spec.graphics.some((g) => g.m === q.m));
}

/**
 * Scores per layout from the meaning test's answers.
 * */
export function scoreMeaning(answers: {layout: string, m: string, role: string, tapM: string|null, tapRole: string|null, ms: number}[]): Record<string, {asked: number, right: number, mixups: number, medianS: number}> {
  const out: Loose = {};
  for (const a of answers) {
    const s = (out[a.layout] ??= { asked: 0, right: 0, mixups: 0, times: [] });
    s.asked++;
    if (a.tapM === a.m && a.tapRole === a.role) s.right++;
    else if (a.tapM && a.tapM !== a.m) s.mixups++;
    s.times.push(a.ms);
  }
  for (const s of Object.values(out)) {
    const t = s.times.sort((x, y) => x - y);
    s.medianS = t.length ? Math.round((t[Math.floor((t.length - 1) / 2)] + t[Math.ceil((t.length - 1) / 2)]) / 200) / 10 : 0;
    delete s.times;
  }
  return out;
}
