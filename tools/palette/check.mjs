#!/usr/bin/env node
/**
 * Can each look of looks.json be read, and told apart? Text on its ground, every pair of meanings for ordinary eyes and three kinds of
 * color blindness, the same in gray, and every meaning against the ride's own colors (theme.css: zones, power, heart rate).
 *   node tools/palette/check.mjs [--json]
 */
import { readFileSync } from 'node:fs';
import { CVD, contrast, deltaE, lab, simulate } from '../audit/vision.mjs';

const { looks } = JSON.parse(readFileSync(new URL('./looks.json', import.meta.url), 'utf8'));
/** The ride's colors at night (theme.css). */
const RIDE = { z1: '#acbfdf', z2: '#7598ec', z3: '#b2bdf5', z4: '#908de0', z5: '#c5bbf4', z6: '#a486d7', z7: '#d6baf0', power: '#eedbbd', 'heart rate': '#e185d5' };
const EYES = { ordinary: (c) => c, ...Object.fromEntries(Object.keys(CVD).map((k) => [k, (c) => simulate(c, k)])) };
const ROLES = ['finished', 'press', 'work', 'warn'];
const round = (v) => Math.round(v * 10) / 10;

/** @param {object} l one look @returns {object} every number, and what falls short */
export function measure(l) {
  const short = [], reads = {}, apart = {}, ride = {};
  const need = (ok, words) => { if (!ok) short.push(words); };
  for (const k of ['strong', 'text', 'muted', 'work', 'warn', 'finished']) { reads[k] = round(contrast(l[k], l.bg)); need(reads[k] >= 4.5, `${k} on the page ${reads[k]}:1`); }
  reads['words on the button'] = round(contrast(l.onPress, l.press)); need(reads['words on the button'] >= 4.5, 'words on the button');
  reads['button on the page'] = round(contrast(l.press, l.bg)); need(reads['button on the page'] >= 3, 'button on the page');
  for (const [i, a] of ROLES.entries()) for (const b of ROLES.slice(i + 1)) {
    const d = Object.fromEntries(Object.entries(EYES).map(([eye, see]) => [eye, round(deltaE(see(l[a]), see(l[b])))]));
    d.gray = round(Math.abs(lab(l[a])[0] - lab(l[b])[0]));
    apart[`${a} / ${b}`] = d;
    need(d.ordinary >= 20, `${a} and ${b}, ordinary eyes: ${d.ordinary}`);
    for (const eye of Object.keys(CVD)) need(d[eye] >= 15, `${a} and ${b}, ${eye}: ${d[eye]}`);
  }
  for (const a of ROLES.filter((r) => r !== 'press')) { // a button is a filled shape with a word in it, never a mark in a chart
    const near = Object.entries(RIDE).flatMap(([n, c]) => Object.entries(EYES).map(([eye, see]) => ({ n, eye, d: round(deltaE(see(l[a]), see(c))) }))).sort((x, y) => (x.d - (x.eye === 'ordinary' ? 5 : 0)) - (y.d - (y.eye === 'ordinary' ? 5 : 0)))[0];
    ride[a] = near; need(near.d >= (near.eye === 'ordinary' ? 20 : 15), `${a} beside the ride's ${near.n}, ${near.eye}: ${near.d}`);
  }
  return { reads, apart, ride, short };
}

if (process.argv[1] && import.meta.url.endsWith('/tools/palette/check.mjs') && process.argv[1].endsWith('check.mjs')) {
  const all = Object.fromEntries(Object.entries(looks).map(([k, l]) => [k, measure(l)]));
  if (process.argv.includes('--json')) console.log(JSON.stringify(all, null, 1));
  else for (const [k, m] of Object.entries(all)) { console.log(`\n${k}`, m.reads, `\n${Object.entries(m.apart).map(([p, d]) => `  ${p}: ${Object.values(d).join(' ')}`).join('\n')}\n `, m.ride, '\n  short:', m.short); }
}
