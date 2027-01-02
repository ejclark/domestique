#!/usr/bin/env node
/**
 * Can everybody read the looks of looks.json, and tell their meanings apart? Every number is taken as ordinary eyes see it and as the three
 * common kinds of color blindness do (protan, deutan, tritan), and brightness once more in plain gray, where shape and words have to do the rest.
 *   node tools/palette/check.mts [--json]
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CVD, contrast, deltaE, lab, simulate } from '../audit/vision.mts';

const { base, looks: own } = JSON.parse(readFileSync(new URL('./looks.json', import.meta.url), 'utf8'));
/** Every look, whole: what they share, and its own paint. */
export const LOOKS = Object.fromEntries(Object.entries<Record<string, string>>(own).map(([k, l]) => [k, { ...base, ...l }]));
/** The ride's colors at night (theme.css). */
const RIDE = { z1: '#acbfdf', z2: '#7598ec', z3: '#b2bdf5', z4: '#908de0', z5: '#c5bbf4', z6: '#a486d7', z7: '#d6baf0', power: '#eedbbd', 'heart rate': '#e185d5' };
const EYES = { ordinary: (c) => c, ...Object.fromEntries(Object.keys(CVD).map((k) => [k, (c) => simulate(c, k)])) };
const ROLES = ['finished', 'press', 'work', 'warn'];
/** WORDS and SHAPE: contrast on the page. PAINT: as bright as that for a mark with no word beside it. COLOR: below this a color looks gray (CIELAB chroma). */
export const NEED = { words: 4.5, shape: 3, paint: 5, color: 30, ordinary: 20, blind: 15, gray: 12 };
const round = (v) => Math.round(v * 10) / 10;
const colorOf = (c) => Math.hypot(...lab(c).slice(1));

/** @param l one look, whole @returns every number, and what falls short */
export function measure(l: Loose): Loose {
  const short = [], reads: Loose = {}, paint: Loose = {}, apart: Loose = {}, ride: Loose = {};
  const need = (ok, words) => { if (!ok) short.push(words); };
  const seen = (f) => Object.fromEntries(Object.entries(EYES).map(([eye, see]) => [eye, round(f(see))]));
  const all = (k, what, least) => { for (const [eye, v] of Object.entries(what)) need(v >= least, `${k}, ${eye}: ${v}, needs ${least}`); return what; };
  for (const k of ['strong', 'text', 'muted', 'work', 'warn']) reads[k] = all(`${k} on the page`, seen((see) => contrast(see(l[k]), see(l.bg))), NEED.words);
  reads.button = all('words on the button', seen((see) => contrast(see(l.onPress), see(l.press))), NEED.words);
  reads.buttonOnPage = all('button on the page', seen((see) => contrast(see(l.press), see(l.bg))), NEED.shape);
  paint.bright = all('the paint on the page', seen((see) => contrast(see(l.finished), see(l.bg))), NEED.paint);
  paint.color = all('color left in the paint', seen((see) => colorOf(see(l.finished))), NEED.color);
  for (const [i, a] of ROLES.entries()) for (const b of ROLES.slice(i + 1)) {
    const d = seen((see) => deltaE(see(l[a]), see(l[b])));
    for (const [eye, v] of Object.entries(d)) need(v >= (eye === 'ordinary' ? NEED.ordinary : NEED.blind), `${a} and ${b}, ${eye}: ${v}`);
    d.gray = round(Math.abs(lab(l[a])[0] - lab(l[b])[0]));
    need(d.gray >= NEED.gray, `${a} and ${b}, as bright as each other in gray: ${d.gray}`);
    apart[`${a} / ${b}`] = d;
  }
  for (const a of ROLES.filter((r) => r !== 'press')) { // a button is a filled shape with a word in it, never a mark in a chart
    const near = Object.entries(RIDE).flatMap(([n, c]) => Object.entries(seen((see) => deltaE(see(l[a]), see(c)))).map(([eye, d]) => ({ n, eye, d, over: d - (eye === 'ordinary' ? NEED.ordinary : NEED.blind) }))).sort((x, y) => x.over - y.over)[0];
    ride[a] = near; need(near.over >= 0, `${a} beside the ride's ${near.n}, ${near.eye}: ${near.d}`);
  }
  return { reads, paint, apart, ride, short };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = Object.fromEntries(Object.entries(LOOKS).map(([k, l]) => [k, measure(l)]));
  if (process.argv.includes('--json')) console.log(JSON.stringify(all, null, 1));
  else for (const [k, m] of Object.entries(all)) console.log(`\n${k}`, m.paint, `\n${Object.entries(m.apart).map(([p, d]) => `  ${p}: ${Object.values(d).join(' ')}`).join('\n')}\n `, m.ride, '\n  short:', m.short);
}
