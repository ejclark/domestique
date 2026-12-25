#!/usr/bin/env node
/**
 * Plant one fault into the moving figure. No model. Each clip becomes one sheet of sixteen frames with their seconds, which is
 * how a judge gets to see movement, and with --big one frame large.
 *
 *   node tools/plant/clips.mjs --out <folder> --key <file.json> [--seed 1] [--each 3] [--clean 10] [--only id,id] [--dose 0.25,0.5: how much of the fault] [--frames <folder>: every frame as a picture, for an mp4]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Cdp, findChrome, launch } from '../e2e/run.mjs';
import { MAC_LAPTOP } from '../e2e/devices.mjs';
import { dark, laptop } from './bases.mjs';
import { dice, heldBack, shuffle } from './dice.mjs';
import { frame, MOVES, repBox, repPhase } from './draw.mjs';
import { BENDS } from './faults-body.mjs';

const args = process.argv.slice(2);
const opt = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
const seed = opt('--seed', '1');
const only = opt('--only')?.split(',');
const doses = opt('--dose', '1').split(',').map(Number);
const [N, GAP] = [16, 0.3];

/** The lift under way at a second of the clip, with the fault in it. */
export function clipFrame(lift, plant, sec) {
  const move = MOVES[lift];
  const m = { repAt: (s) => repPhase(move.tempo, ((s % 60) + 60) % 60, move.starts) };
  const at = (s) => (plant?.at ? plant.at(s, m) : m.repAt(s));
  const make = plant?.make?.(lift, dice(`${seed}-${lift}-${plant.id}`)) ?? {};
  const own = make.at ? (s) => make.at(s, m) : at;
  const dose = plant?.dose ?? 1;
  const t = m.repAt(sec) + dose * (own(sec) - m.repAt(sec));
  let { bend } = make;
  if (bend && dose < 1) { const whole = bend; bend = (j, about) => { const was = structuredClone(j); whole(j, about); weaken(was, j, dose); }; }
  if (make.freezeFar) { // one arm goes, the other stays where it began
    const still = frame({ lift, t: 0 }).joints.far;
    bend = (j) => { j.far.elbow = still.elbow; j.far.wrist = still.wrist; };
  }
  const prims = (list, j, k) => (make.prims ?? ((l) => l))(list.filter((q) => q.k !== 'rect' || q.rx !== 10), j, k); // without the card's own edge
  return frame({ lift, t, clock: sec, bend, hold: make.hold, prims, muscles: make.muscles, box: wide(repBox(move)) });
}
/** Take a bent body part of the way back to the good one: how small may a fault get before nobody sees it? */
function weaken(was, now, dose) {
  for (const k of Object.keys(now)) {
    if (Array.isArray(now[k]) && Array.isArray(was[k])) now[k] = now[k].map((v, i) => (typeof v === 'number' ? was[k][i] + dose * (v - was[k][i]) : v));
    else if (now[k] && typeof now[k] === 'object' && was[k]) weaken(was[k], now[k], dose);
  }
}
/** A little more room than the app leaves, so that what slides or jumps stays in the picture. */
const wide = (box) => { const [x, y, w, h] = box.split(' ').map(Number); return [x - 14, y - 8, w + 28, h + 12].join(' '); };

/** Every joint through the whole clip: what a plain-code check gets to see. */
export const track = (lift, plant, { sec = N * GAP, fps = 30 } = {}) => Array.from({ length: Math.round(sec * fps) }, (_, i) => ({ sec: i / fps, ...clipFrame(lift, plant, i / fps).joints }));

const cell = (svg, sec) => `<div class="c">${svg}<b>${sec.toFixed(1)} s</b></div>`;
const PAGE = (body, cols) => `<!doctype html><html><head><link rel="stylesheet" href="theme.css"><link rel="stylesheet" href="strength.css"><style>html,body{margin:0;background:#040a16}main{display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px;padding:4px;box-sizing:border-box;width:100vw;height:100vh;grid-auto-rows:1fr}.c{position:relative;border:1px solid #23304d;overflow:hidden}.c svg{width:100%!important;height:100%!important;max-height:none!important}.c b{position:absolute;left:6px;top:4px;font:600 17px sans-serif;color:#8fa3c8}</style></head><body><main>${body}</main></body></html>`;

/** Lifts that the whole program uses, most used first; hidden plants also get lifts no training plant had. */
const LIFTS = ['db-bench', 'curl', 'row', 'bodyweight-squat', 'goblet-squat', 'rdl', 'incline-press', 'ohp', 'hammer-curl', 'ez-floor-press', 'split-squat', 'leg-extension', 'seated-ohp', 'glute-bridge'];

async function main() {
  const out = resolve(opt('--out'));
  const each = Number(opt('--each', 3)), cleans = Number(opt('--clean', 10));
  mkdirSync(out, { recursive: true });
  const back = heldBack(BENDS);
  const r = dice(`clips-${seed}`);
  const jobs = [];
  for (const f of BENDS) {
    if (only && !only.includes(f.id)) continue;
    for (const lift of shuffle(LIFTS.filter((id) => !f.lifts || f.lifts(id)), r).slice(0, f.kind === 'motion' ? each : 1)) for (const dose of doses) jobs.push({ lift, plant: { ...f, dose } });
  }
  if (!only) for (const lift of shuffle(LIFTS, r).slice(0, cleans)) jobs.push({ lift, plant: null });
  const site = await laptop();
  const browser = await launch(findChrome());
  const cdp = await Cdp.open(browser.ws);
  const rows = [];
  try {
    const p = await cdp.page({ ...MAC_LAPTOP, metrics: { ...MAC_LAPTOP.metrics, width: 1600, height: 1200, deviceScaleFactor: 1 } });
    await dark(p);
    await p.go(`${site.url}strength.css`);
    const draw = async (html, file) => {
      const { frameTree } = await p.send('Page.getFrameTree');
      await p.send('Page.setDocumentContent', { frameId: frameTree.frame.id, html });
      await p.evaluate(`Promise.all([...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.sheet || new Promise((ok) => { l.onload = l.onerror = ok; }))).then(() => new Promise((ok) => setTimeout(ok, 30))).then(() => 1)`);
      writeFileSync(file, Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    };
    const nothing = jobs.filter(({ lift, plant }) => plant && Array.from({ length: N }, (_, k) => clipFrame(lift, plant, k * GAP).svg === clipFrame(lift, null, k * GAP).svg).every(Boolean));
    if (nothing.length) console.error(`nothing planted in: ${nothing.map((j) => `${j.plant.id} on ${j.lift}`).join(', ')}`);
    const list = shuffle(jobs.filter((j) => !nothing.includes(j)), dice(`clip-names-${seed}`));
    for (const [i, { lift, plant }] of list.entries()) {
      const id = `c${seed}-${String(i + 1).padStart(3, '0')}`;
      const cells = Array.from({ length: N }, (_, k) => cell(clipFrame(lift, plant, k * GAP).svg, k * GAP)).join('');
      await draw(PAGE(cells, 4), join(out, `${id}.png`));
      const { tempo, name } = MOVES[lift];
      rows.push({ id, lift, name, tempo: `lowering takes ${tempo.down} s, lifting ${tempo.up} s, half a second still at each end`, held: Boolean(plant && back.has(plant.id)), faults: plant ? [{ id: plant.id, ...(plant.dose < 1 && { dose: plant.dose }), kind: plant.kind, hurts: plant.hurts, subtle: Boolean(plant.subtle), what: plant.what }] : [] });
    }
  } finally { await browser.stop(); site.close(); }
  writeFileSync(resolve(opt('--key')), `${JSON.stringify(rows, null, 1)}\n`);
  console.log(`${rows.length} clips: ${rows.filter((x) => !x.faults.length).length} clean, ${rows.filter((x) => x.held).length} held back`);
}
if (process.argv[1]?.endsWith('plant/clips.mjs')) main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
