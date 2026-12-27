/**
 * The light that ties a rest together (Eric, Dec 26: "a hard connection"): out of the lit end of the clock's bar, down the left side, under the step's words, to the
 * very joint they name, where it opens into the line or angle to keep. One light at a time; between two steps there is none. It knows where the parts of the
 * page are by asking them, and where the joints are from the 3D lifter (in3d.js lightNow); with the flat figure it ends under the words.
 *
 *   restWire(canvas) -> { draw({ moment, tec, now }), clear() }
 *     moment: rounds-film.js moment(t), null for the quiet part of a rest; tec, now: where on the bar the technique begins and where the rest is, 0..1; tec null: no bar (before the first lift)
 */
import { route, drawRail } from '../wire.js';
import { drawChalk, drawLoop } from '../chalk-line.js';

/** The place on the list of what to avoid (part-film.js). */
const AVOID = 3;
/** The glow round a live wire: the blue of an arc. */
const ARC = { wire: [126, 212, 255], glow: [64, 170, 255] };
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => { const x = clamp(v); return x * x * (3 - 2 * x); }, out = (v) => 1 - (1 - clamp(v)) ** 3;
/** Seconds into a step: the light's way there, when it lands, when what it draws may begin; and how long it takes to leave. */
export const TIMES = { go: 1.15, land: 1.05, draw: 1.3, leave: 0.45 };
/** Where the page's parts are asked for again, ms: a window that is dragged, a question that came. */
const LOOK_MS = 400;

/** "rgb(98, 220, 240)" or "#62dcf0" as numbers. */
export const rgbOf = (c) => { const h = /^#(\w{6})$/.exec(c.trim()); return h ? [0, 2, 4].map((i) => parseInt(h[1].slice(i, i + 2), 16)) : (c.match(/[\d.]+/g) ?? [255, 255, 255]).slice(0, 3).map(Number); };

/**
 * The way for a step: from the bar's lit end, down, along the left, under the words, to the spot; no spot: it ends under the words.
 * @param {{bar: {x: number, y: number}|null, left: number, gutter: number, base: number, end: number, spot: number[]|null, unit: number}} o unit: px of one px of the 864 by 491 drawing
 */
export function wayOf({ bar, left, gutter, base, end, spot, unit }) {
  const from = bar ? [[bar.x, bar.y], [bar.x, gutter], [left, gutter], [left, base]] : [[left, base]];
  if (!spot) return route([...from, [end, base]], 8 * unit);
  const bend = Math.min(Math.max(end + 14 * unit, spot[0] - Math.abs(spot[1] - base) * 0.8), spot[0] - 10 * unit);
  return route([...from, [end, base], [Math.max(bend, end + 1), base], spot], 8 * unit);
}

/** Under the words from their first letter to their last, then to the spot in one sweep; no spot: only under the words. */
export function sweepOf({ words, at, spot, unit }) {
  if (!spot) return route([[words.l, at], [words.r, at]], 1);
  const c = [words.r + Math.max(40 * unit, (spot[0] - words.r)) * 0.62, at + 16 * unit * Math.sign(at - spot[1] || 1)], sweep = Array.from({ length: 25 }, (_, i) => { const v = i / 24, w = 1 - v; return [w * w * words.r + 2 * w * v * c[0] + v * v * spot[0], w * w * at + 2 * w * v * c[1] + v * v * spot[1]]; });
  return route([[words.l, at + unit], [(words.l + words.r) / 2, at - 0.6 * unit], ...sweep], 6 * unit);
}

export function restWire(canvas) {
  const live = canvas.parentNode, x = canvas.getContext?.('2d'), $ = (id) => document.getElementById(id);
  let page = null, looked = 0, was = '', cue = [255, 255, 255], red = cue, color = cue, quiet = color, ink = color, night = color, lit = -1;
  /** Where the parts of the page are, px from the canvas's own corner. */
  const look = (now) => {
    const kind = document.documentElement.dataset.line ?? ''; if (page && page.kind === kind && now - looked < LOOK_MS) return page;
    looked = now;
    const box = canvas.getBoundingClientRect(); if (box.width < 2) return (page = null);
    const rect = (e) => { const b = e.getBoundingClientRect(); return { l: b.left - box.left, r: b.right - box.left, t: b.top - box.top, b: b.bottom - box.top }; };
    const steps = [...$('steps').children].map((li) => { const words = document.createRange(); words.selectNodeContents(li); const u = box.width / live.offsetWidth || 1; if (li.dataset.under) x.font = '600 18px sans-serif'; return { ...rect(li), r: Math.max(rect(words).r, li.dataset.under ? rect(li).l + (35 + x.measureText(li.dataset.under).width) * u : 0) }; }), unit = box.width / live.offsetWidth || 1, css = getComputedStyle(live);
    [cue, red, quiet, ink, night] = ['--cue', '--bad', '--muted', '--strong', '--shade'].map((n) => rgbOf(css.getPropertyValue(n)));
    return (page = { kind, box, steps, unit, bar: rect($('rest-line')) });
  };
  const clear = () => { if (was === '') return; was = ''; x?.clearRect(0, 0, canvas.width, canvas.height); };

  function draw({ moment = null, tec = null, now = 0, light = null }) {
    const p = x && look(performance.now()); if (!p || !p.steps.length) return clear();
    const { box, steps, unit, bar } = p, dots = Math.min(globalThis.devicePixelRatio || 1, 1.5), [W, H] = [box.width, box.height], step = moment && moment.step >= 0 ? moment.step : -1;
    if (step !== lit) { lit = step; looked = 0; }
    const left = steps[0].l - 9 * unit, gutter = steps[0].t - 24 * unit, y = (bar.t + bar.b) / 2, xOf = (u) => bar.l + (bar.r - bar.l) * u, base = (n) => steps[n].b + 5.5 * unit; // clear of the tails of y and p
    const key = step < 0 ? `asleep|${[W, H, left, gutter, base(steps.length - 1), tec === null ? '' : Math.round(xOf(Math.max(tec, now)))].join()}` : ''; if (key && key === was) return;
    was = key || 'lit';
    if (canvas.width !== Math.round(W * dots) || canvas.height !== Math.round(H * dots)) { canvas.width = Math.round(W * dots); canvas.height = Math.round(H * dots); }
    x.setTransform(dots, 0, 0, dots, 0, 0); x.clearRect(0, 0, W, H);
    const from = tec === null ? null : { x: xOf(Math.max(tec, now)), y }, ends = steps.map((_, n) => base(n));
    const style = document.documentElement.dataset.line ?? 'chalk'; // chalk | light | air: three tries for Eric, one stays
    x.globalAlpha = 1;
    if (step < 0 || !steps[step]) return;
    color = step === AVOID ? red : cue; // the mistake is never in the technique's own light
    const { u, whole, there } = moment, rest = whole - u, power = 1 - ease((TIMES.leave - rest) / TIMES.leave), on = ([a, b]) => [a - box.left, b - box.top];
    const spot = light ? on(light.at) : null, land = spot ? ease((u - TIMES.land) / 0.35) : 0, shine = { color, power, width: 5 * unit, edge: night, sway: 0.5 * unit };
    if (light && land > 0.01) draws(light, { on, unit, power, land, o: ease((u - TIMES.draw) / 0.9) * (light.grow === 'hold' ? ease((there - 0.05) / 0.7) : 1), shine });
    const r = 15 * unit * (style === 'light' ? 0.9 : 1), words = { l: steps[step].l + 33 * unit, r: steps[step].r + 4 * unit }, go = out((u - 0.1) / TIMES.go), at = base(step);
    /** Where a line from there meets the loop round the spot. */
    const rim = (p) => { const l = Math.hypot(p[0] - spot[0], p[1] - spot[1]) || 1; return [spot[0] + ((p[0] - spot[0]) / l) * r, spot[1] + ((p[1] - spot[1]) / l) * r]; };
    if (style === 'light') lamp(route([[words.l, at], [words.r, at], ...(spot ? [[Math.min(Math.max(words.r + 14 * unit, spot[0] - Math.abs(spot[1] - at) * 0.8), spot[0] - 10 * unit), at], rim([spot[0] - 60 * unit, spot[1] + 75 * unit])] : [])], 8 * unit), { go, power, unit, spot, land, r });
    else {
      const way = sweepOf({ words, at, spot: spot && rim([spot[0] - 60 * unit, spot[1] + 46 * unit]), unit });
      if (style === 'air') air(way, { go, power, unit, spot, land, r });
      else {
        drawChalk(x, way.cut(0, way.length * go), { ...shine, width: 6.8 * unit, ends: [30 * unit, spot && go > 0.98 ? 1 : 16 * unit] });
        if (land > 0) drawLoop(x, spot, { ...shine, r, width: 5.6 * unit, share: ease((u - TIMES.land) / 0.55) });
      }
    }
    if (step === AVOID && moment.drift > 0.02) cross(spot, 11 * unit, moment.drift * power, 3.4 * unit);
  }
  const pen = (pts, w, c, a) => { if (pts.length < 2 || a < 0.01) return; x.globalAlpha = a; x.strokeStyle = `rgb(${c})`; x.lineWidth = w; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); };
  /** A live wire: electricity burning blue-white, as an arc does. It glows only where it isn't over him, and closes round the joint in two rings. */
  function lamp(way, { go, power, unit, spot, land, r }) {
    const blue = color === red ? red : ARC.wire, to = way.length * go, off = way.cut(0, Math.max(1, Math.min(to, way.length - (spot ? 34 * unit : 0))));
    x.save(); x.lineCap = x.lineJoin = 'round'; x.globalCompositeOperation = 'lighter'; for (const [w, o] of [[24, 0.06], [14, 0.1], [7.5, 0.2]]) pen(off, w * unit, color === red ? red : ARC.glow, o * power); x.globalCompositeOperation = 'source-over';
    pen(way.cut(0, to), 5.4 * unit, night, 0.5 * power); pen(way.cut(0, to), 3.4 * unit, blue, power); pen(way.cut(0, to), 1.3 * unit, ink, 0.9 * power);
    const ring = (q) => Array.from({ length: 49 }, (_, i) => [spot[0] + Math.cos((i / 24) * Math.PI) * q, spot[1] + Math.sin((i / 24) * Math.PI) * q]);
    if (spot && land > 0) { for (const [q, w, o] of [[r, 3.4, 1], [r + 6 * unit, 1.5, 0.7]]) { pen(ring(q), w * unit + 2.4 * unit, night, 0.55 * o * land * power); pen(ring(q), w * unit, blue, o * land * power); } pen(ring(r), 1.2 * unit, ink, 0.9 * land * power); }
    x.restore();
  }
  /** The wind: it runs under the words and parts round the joint, as air does round a rider. The strands thin out before they are over him. */
  function air(way, { go, power, unit, spot, land, r }) {
    x.save(); x.lineCap = 'round'; x.lineJoin = 'round'; const L = way.length;
    for (const [d, from, w, o] of [[2, 0.2, 1.4, 0.6], [-1.6, 0.34, 1.4, 0.6], [1, 0.05, 2.3, 0.95], [-0.8, 0.14, 2.3, 0.95], [0, 0, 3.4, 1]]) {
      const first = from * L, stop = first + (L - first) * go, pts = [];
      for (let s = first; s <= stop; s += 3 * unit) { const p = way.at(s), a = way.at(Math.max(0, s - 3 * unit)), b = way.at(Math.min(L, s + 3 * unit)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, near = spot ? Math.exp(-(((s - L) / (34 * unit)) ** 2)) : 0, h = (d * 4.4 + Math.sign(d) * near * 13) * unit; pts.push([p[0] - ((b[1] - a[1]) / l) * h, p[1] + ((b[0] - a[0]) / l) * h + 7 * unit * Math.max(0, 1 - s / (L * 0.72))]); }
      if (pts.length < 3) continue;
      const [p, q] = [pts[0], pts.at(-1)], fade = (c, k) => { const g = x.createLinearGradient(p[0], 0, q[0], 0), at = (v, m) => g.addColorStop(v, `rgba(${c.join()},${m * k * o * power})`); at(0, 0); at(0.25, 1); at(d ? 0.82 : 1, 1); if (d) at(1, 0.12); return g; };
      for (const [wide, c, k] of [[w + 2.2, night, 0.5], [w, color, 1]]) { x.globalAlpha = 1; x.strokeStyle = fade(c, k); x.lineWidth = wide * unit; x.beginPath(); pts.forEach((v, i) => (i ? x.lineTo(...v) : x.moveTo(...v))); x.stroke(); }
    }
    if (spot && land > 0) { const ring = Array.from({ length: 49 }, (_, i) => [spot[0] + Math.cos((i / 24) * Math.PI) * r * 0.72, spot[1] + Math.sin((i / 24) * Math.PI) * r * 0.72]); pen(ring, 5.8 * unit, night, 0.55 * land * power); pen(ring, 3.4 * unit, color, land * power); }
    x.restore();
  }
  /** Over the spot, once it is wrong there: never the color alone. */
  function cross([a, b], r, o, width) {
    x.save(); x.lineCap = 'round'; x.globalAlpha = o;
    for (const [w, c] of [[width * 2.4, night], [width, ink]]) { x.strokeStyle = `rgb(${c})`; x.lineWidth = w; x.beginPath(); for (const s of [1, -1]) { x.moveTo(a - r, b - r * s); x.lineTo(a + r, b + r * s); } x.stroke(); }
    x.restore();
  }
  /** What the light draws once it is there. */
  function draws({ guide, line, fan, label }, { on, unit, power, land, o, shine }) {
    x.save(); x.lineCap = x.lineJoin = 'round';
    x.globalAlpha = land * power * 0.75; x.strokeStyle = `rgb(${color.map((c) => c + (255 - c) * 0.42)})`; x.lineWidth = 2.2 * unit; x.setLineDash([1.4 * unit, 6 * unit]);
    for (const l of guide) { x.beginPath(); l.map(on).forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); }
    x.setLineDash([]); x.globalAlpha = 1;
    if (o > 0.01) {
      if (fan) drawChalk(x, route((color === red ? [...fan, fan[0]] : fan.slice(1)).map(on), 1).pts, { ...shine, power: power * o });
      for (const l of line) { const w = route(l.map(on), 1); if (w.length > 1) drawChalk(x, w.cut(0, w.length * o), shine); }
      if (label) { const [a, c] = on(label.at); x.globalAlpha = ease((o - 0.6) / 0.4) * power; x.font = `700 ${26 * unit}px ${getComputedStyle(live).getPropertyValue('--font-num') || 'sans-serif'}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 5.4 * unit; x.strokeStyle = `rgb(${night})`; x.strokeText(label.text, a, c); x.fillStyle = `rgb(${ink})`; x.fillText(label.text, a, c); }
    }
    x.restore();
  }
  return { draw, clear };
}
