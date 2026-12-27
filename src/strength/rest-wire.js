/**
 * The light that ties a rest together (Eric, Dec 26: "a hard connection"): out of the lit end of the clock's bar, down the left side, under the step's words, to the
 * very joint they name, where it opens into the line or angle to keep. One light at a time; between two steps there is none. It knows where the parts of the
 * page are by asking them, and where the joints are from the 3D lifter (in3d.js lightNow); with the flat figure it ends under the words.
 *
 *   restWire(canvas) -> { draw({ moment, tec, now }), clear() }
 *     moment: rounds-film.js moment(t), null for the quiet part of a rest; tec, now: where on the bar the technique begins and where the rest is, 0..1; tec null: no bar (before the first lift)
 */
import { route, drawRail, drawWire, drawLanding, glow } from '../wire.js';

/** The place on the list of what to avoid (part-film.js). */
const AVOID = 3;
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => { const x = clamp(v); return x * x * (3 - 2 * x); }, out = (v) => 1 - (1 - clamp(v)) ** 3;
/** Seconds into a step: the light's way there, when it lands, when what it draws may begin; and how long it takes to leave. */
export const TIMES = { go: 1.15, land: 1.05, draw: 1.3, leave: 0.45 };
/** Where the page's parts are asked for again, ms: a window that is dragged, a question that came. */
const LOOK_MS = 400;

/** "rgb(255, 79, 190)" or "#ff4fbe" as numbers. */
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

export function restWire(canvas) {
  const live = canvas.parentNode, x = canvas.getContext?.('2d'), $ = (id) => document.getElementById(id);
  let page = null, looked = 0, was = '', pink = [255, 255, 255], red = pink, color = pink, quiet = color, ink = color, night = color, lit = -1;
  /** Where the parts of the page are, px from the canvas's own corner. */
  const look = (now) => {
    if (page && now - looked < LOOK_MS) return page;
    looked = now;
    const box = canvas.getBoundingClientRect(); if (box.width < 2) return (page = null);
    const rect = (e) => { const b = e.getBoundingClientRect(); return { l: b.left - box.left, r: b.right - box.left, t: b.top - box.top, b: b.bottom - box.top }; };
    const steps = [...$('steps').children].map((li) => { const words = document.createRange(); words.selectNodeContents(li); const u = box.width / live.offsetWidth || 1; if (li.dataset.under) x.font = '600 18px sans-serif'; return { ...rect(li), r: Math.max(rect(words).r, li.dataset.under ? rect(li).l + (35 + x.measureText(li.dataset.under).width) * u : 0) }; }), unit = box.width / live.offsetWidth || 1, css = getComputedStyle(live);
    [pink, red, quiet, ink, night] = ['--wire', '--bad', '--muted', '--strong', '--shade'].map((n) => rgbOf(css.getPropertyValue(n)));
    return (page = { box, steps, unit, bar: rect($('rest-line')) });
  };
  const clear = () => { if (was === '') return; was = ''; x?.clearRect(0, 0, canvas.width, canvas.height); };

  function draw({ moment = null, tec = null, now = 0, light = null }) {
    const p = x && look(performance.now()); if (!p || !p.steps.length) return clear();
    const { box, steps, unit, bar } = p, dots = Math.min(globalThis.devicePixelRatio || 1, 1.5), [W, H] = [box.width, box.height], step = moment && moment.step >= 0 ? moment.step : -1;
    if (step !== lit) { lit = step; looked = 0; }
    const left = steps[0].l - 9 * unit, gutter = steps[0].t - 24 * unit, y = (bar.t + bar.b) / 2, xOf = (u) => bar.l + (bar.r - bar.l) * u, base = (n) => steps[n].b + 3 * unit;
    const key = step < 0 ? `asleep|${[W, H, left, gutter, base(steps.length - 1), tec === null ? '' : Math.round(xOf(Math.max(tec, now)))].join()}` : ''; if (key && key === was) return;
    was = key || 'lit';
    if (canvas.width !== Math.round(W * dots) || canvas.height !== Math.round(H * dots)) { canvas.width = Math.round(W * dots); canvas.height = Math.round(H * dots); }
    x.setTransform(dots, 0, 0, dots, 0, 0); x.clearRect(0, 0, W, H);
    const from = tec === null ? null : { x: xOf(Math.max(tec, now)), y }, ends = steps.map((_, n) => base(n));
    // asleep: the way it can go, from the bar along the three steps
    const rail = route([...(from ? [[from.x, y + 2 * unit], [from.x, gutter], [left, gutter]] : [[left, steps[0].t]]), [left, ends.at(-1)]], 8 * unit);
    drawRail(x, rail, { color: quiet, power: step < 0 ? 0.5 : 0.6, width: 2.7 * unit });
    x.globalAlpha = 0.6; x.fillStyle = `rgb(${quiet})`; for (const e of ends) { x.beginPath(); x.arc(left, e, 3.2 * unit, 0, 7); x.fill(); }
    x.globalAlpha = 1;
    if (step < 0 || !steps[step]) return;
    color = step === AVOID ? red : pink; // the mistake is never in the technique's own light
    const plain = step === AVOID; // red is a line and a cross: no glow, nothing filled in, so none of it lands on his skin
    const { u, whole, there } = moment, rest = whole - u, power = 1 - ease((TIMES.leave - rest) / TIMES.leave), on = ([a, b]) => [a - box.left, b - box.top];
    const spot = light ? on(light.at) : null, way = wayOf({ bar: from, left, gutter, base: base(step), end: steps[step].r + 4 * unit, spot, unit }), land = spot ? ease((u - TIMES.land) / 0.35) : 0;
    const shine = { color, power, width: 2.3 * unit, ...(plain && { bare: Infinity }) };
    if (light && land > 0.01) draws(light, { on, unit, power, land, o: ease((u - TIMES.draw) / 0.9) * (light.grow === 'hold' ? ease((there - 0.05) / 0.7) : 1), shine });
    const last = plain && spot ? way.length - way.pts.reduce((far, p, i, all) => (i && Math.abs(p[1] - base(step)) < 1 ? way.lengthTo(i) : far), 0) : 0; // from the words' line on it may lie over him
    drawWire(x, way, { ...shine, width: 3.6 * unit, to: way.length * out((u - 0.1) / TIMES.go), head: plain ? 0 : 1 - ease((u - 0.95) / 0.4), bare: last });
    if (land > 0) drawLanding(x, spot, { color, power: land * power, ring: 1 - land, r: 5.4 * unit, bare: plain });
    if (step === AVOID && moment.drift > 0.02) cross(spot, 11 * unit, moment.drift * power, 3.4 * unit);
  }
  /** Over the spot, once it is wrong there: never the color alone. */
  function cross([a, b], r, o, width) {
    x.save(); x.lineCap = 'round'; x.globalAlpha = o;
    for (const [w, c] of [[width * 2.4, night], [width, ink]]) { x.strokeStyle = `rgb(${c})`; x.lineWidth = w; x.beginPath(); for (const s of [1, -1]) { x.moveTo(a - r, b - r * s); x.lineTo(a + r, b + r * s); } x.stroke(); }
    x.restore();
  }
  /** What the light draws once it is there. */
  function draws({ guide, line, fan, label }, { on, unit, power, land, o, shine }) {
    x.save(); x.lineCap = x.lineJoin = 'round'; const [r, g, b] = color;
    x.globalAlpha = land * power * 0.75; x.strokeStyle = `rgb(${color.map((c) => c + (255 - c) * 0.42)})`; x.lineWidth = 2.2 * unit; x.setLineDash([1.4 * unit, 6 * unit]);
    for (const l of guide) { x.beginPath(); l.map(on).forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); }
    x.setLineDash([]); x.globalAlpha = 1;
    if (o > 0.01) {
      if (fan && color === red) drawWire(x, route([...fan, fan[0]].map(on), 1), { ...shine, power: power * o }); else if (fan) { x.fillStyle = `rgba(${r},${g},${b},${0.24 * o * power})`; x.beginPath(); fan.map(on).forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); x.fill(); drawWire(x, route(fan.slice(1).map(on), 1), { ...shine, power: power * o }); }
      for (const l of line) { const w = route(l.map(on), 1); if (w.length > 1) drawWire(x, w, { ...shine, width: 3.2 * unit, to: w.length * o }); }
      if (line.length && o > 0.6 && !fan && color !== red) glow(x, on(line[0].at(-1)), 30 * unit, color, 0.3 * ease((o - 0.6) / 0.4) * power);
      if (label) { const [a, c] = on(label.at); x.globalAlpha = ease((o - 0.6) / 0.4) * power; x.font = `700 ${26 * unit}px ${getComputedStyle(live).getPropertyValue('--font-num') || 'sans-serif'}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 5.4 * unit; x.strokeStyle = `rgb(${night})`; x.strokeText(label.text, a, c); x.fillStyle = `rgb(${ink})`; x.fillText(label.text, a, c); }
    }
    x.restore();
  }
  return { draw, clear };
}
