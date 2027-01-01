#!/usr/bin/env node
/**
 * A lesson as someone at the bench meets it, for readers who have never seen it: the film's own frames in order, with the words
 * that are up at that moment, and what is said (src/strength/lesson/film.ts). Two pictures a way of teaching:
 *   glance.png  four moments of each lift, no voice: someone busy with the weights who looks up now and then
 *   full.png    every moment, with the voice's lines
 *
 *   RESVG=/path/to/@resvg/resvg-js/index.js node tools/lesson/strips.mts <outDir> [--way mend|right|contrast|now] [--ids a,b] [--bare]
 *
 * now: what the lift gets without a lesson (film.ts, teach.ts). --bare: no words at all, for "which of these is wrong?"
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { lessonFilm } from '../../src/strength/lesson/film.js';
import { mainLesson, ON } from '../../src/strength/lesson/index.js';
import { filmFor } from '../../src/strength/film.js';
import { stepsOf } from '../../src/strength/teach.js';
import { esc } from '../../src/strength/card.js';

const [out, ...rest] = process.argv.slice(2);
const opt = (k, or) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : or);
const way = opt('--way', 'mend');
const ids = opt('--ids', ON.slice(0, 5).join()).split(',');
const bare = rest.includes('--bare');
if (!out) throw new Error('usage: strips.mts <outDir> [--way ...] [--ids ...]');
const { Resvg } = await import(pathToFileURL(resolve(process.env.RESVG ?? 'node_modules/@resvg/resvg-js/index.js')).href);

const S = 200;
const CAP = 52;
const TAG = { wrong: 'NOT THIS', right: 'LIKE THIS', why: '' };
const text = (x, y, s, { size = 12, weight = 400, fill = '#fff' }                                                    = {}) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="${weight}" font-family="DejaVu Sans, sans-serif" fill="${fill}">${esc(s)}</text>`;
/** A line broken in two where it is too long for its picture. */
const broken = (s, max = 25) => { if (s.length <= max) return [s]; const k = s.lastIndexOf(' ', Math.max(max, Math.ceil(s.length / 2) + 2)); return [s.slice(0, k), s.slice(k + 1)]; };

/** The words up at t. */
const words = (film, t, ex) => {
  if (film.line) { const l = film.line(t); return l ? { tag: TAG[l.tone], lines: broken(l.text) } : { tag: '', lines: [] }; }
  const on = film.step(t);
  return { steps: stepsOf(ex).map((s, k) => ({ s, on: k === on })) };
};
const cell = (film, ex, t, n, x, y) => {
  const w = words(film, t, ex);
  const cap = bare ? '' : w.steps ? w.steps.map(({ s, on }, k) => text(x + S / 2, y + S + 14 + k * 14, s, { size: 11, weight: on ? 700 : 400, fill: on ? '#fff' : '#8b95ad' })).join('')
    : `${w.tag ? text(x + S / 2, y + S + 13, w.tag, { size: 9, fill: '#b9c2d6' }) : ''}${w.lines.map((s, k) => text(x + S / 2, y + S + 27 + k * 14, s, { weight: 700 })).join('')}`;
  return `${film.svg(t).replace('<svg ', `<svg x="${x}" y="${y}" width="${S}" height="${S}" `)}${text(x + 14, y + 16, String(n), { fill: '#8b95ad' })}${cap}`;
};
const draw = (file, rows, cols) => {
  const H = S + CAP + 18;
  const body = rows.map(({ film, ex, name, times, said }, r) => `${text(60, r * H + 13, name, { size: 11, fill: '#8b95ad' })}${said ? text((cols * S) / 2 + 60, r * H + 13, said, { size: 12, fill: '#c9d2e6' }) : ''}${times.map((t, k) => cell(film, ex, t, k + 1, k * S, r * H + 18)).join('')}`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols * S} ${rows.length * H}">${body}</svg>`.replace(/var\(--[\w-]+,\s*([^)]+)\)/g, '$1');
  writeFileSync(join(out, file), new Resvg(svg, { fitTo: { mode: 'width', value: Math.min(cols * 260, 1900) }, font: { loadSystemFonts: true }, background: '#0b1020' }).render().asPng());
};

mkdirSync(out, { recursive: true });
const films = ids.map((ex, k) => ({ ex, name: `Lift ${k + 1}`, film: way === 'now' ? filmFor(ex, { level: 1, room: Infinity }) : lessonFilm(mainLesson(ex), { way, lead: true }) }));
const from = (film) => { for (let t = 0; t < film.sec; t += 0.1) if (film.step(t) >= 0) return t; return 0; };
draw('glance.png', films.map(({ film, ...o }) => { const a = from(film); return { film, ...o, times: [0.18, 0.45, 0.75].map((u) => a + (film.sec - a) * u).concat(film.sec + 1.5) }; }), 4);
draw('full.png', films.map(({ film, ...o }) => { const a = from(film); return { film, ...o, times: Array.from({ length: 7 }, (_, k) => a + ((film.sec - a) * (k + 0.5)) / 7).concat(film.sec + 1.5), said: film.says && !bare ? `The coach says: ${film.says.map((s) => s.text).join(' … ')}` : '' }; }), 8);
