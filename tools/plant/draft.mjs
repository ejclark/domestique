#!/usr/bin/env node
/**
 * A drafted screen under strain: any self-contained page (or a module that draws one from a list of lifts) with other data, other
 * windows and other eyes, and plain code for what broke: words over each other, words cut off, words too small for a room, a
 * meaning that only a color carries.
 *
 *   node tools/plant/draft.mjs --out <folder> page.html [...]          the page at five sizes and for eyes that can't tell colors apart
 *   … --3d page.html      with 3D drawn by the processor: about 30 s a picture, so one size. Without it a 3D page shows what is left when 3D can't draw
 *   node tools/plant/draft.mjs --out <folder> --lifts page.mjs [--fn A] [--t 12]     the drawing (export: a function of time; its list
 *                                                                                     must be `export const LIFTS = [ … ];`), with eight kinds of workout
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Cdp, findChrome, launch } from '../e2e/run.mjs';

const lift = (name, short, sets, more = {}) => ({ name, short, sets, was: 9, now: 10, unit: 'reps', main: ['chest'], help: ['triceps'], over: 1.1, load: '20 lb each hand', ...more });
const seven = ['Bodyweight squat', 'Dumbbell bench press', 'One-arm dumbbell row', 'Incline dumbbell press', 'Dumbbell curl', 'Lean-away lateral raise', 'Dumbbell Romanian deadlift'];
/** Workouts that really happen, and that a draft made for one good day never met. All made up. */
export const DAYS = {
  one: { what: 'one lift', lifts: [lift('Dumbbell curl', 'Curl', [13, 12])] },
  seven: { what: 'seven lifts', lifts: seven.map((n) => lift(n, n.replace('Dumbbell ', ''), [10, 10, 9])) },
  long: { what: 'the longest names', lifts: ['Chest-supported dumbbell row', 'Single-leg Romanian deadlift', 'Close-grip dumbbell press', 'Lean-away lateral raise', 'Overhead triceps extension'].map((n) => lift(n, n, [10, 10, 10])) },
  heavy: { what: 'wide numbers and five sets', lifts: ['Squat', 'Row', 'Press', 'Curl', 'Raise'].map((n) => lift(n, n, [15, 15, 14, 13, 12], { was: 47.5, now: 52.5, unit: 'lb', load: '52.5 lb each hand' })) },
  first: { what: 'a first workout: nothing to compare with', lifts: seven.slice(0, 5).map((n) => lift(n, n.split(' ').pop(), [10, 10], { was: null, now: undefined, unit: undefined, over: 1 })) },
  half: { what: 'ended after two of five lifts', lifts: seven.slice(0, 5).map((n, i) => lift(n, n.split(' ').pop(), i < 2 ? [10, 10] : [], i < 2 ? {} : { was: null, now: undefined, unit: undefined, over: 1 })) },
  down: { what: 'less than last time', lifts: seven.slice(0, 5).map((n) => lift(n, n.split(' ').pop(), [8, 6, 5], { was: 12, now: 8, over: 0.7 })) },
  single: { what: 'one set, one rep', lifts: seven.slice(0, 5).map((n) => lift(n, n.split(' ').pop(), [1], { was: 1, now: 1, over: 1 })) },
};
const SIZES = [[1920, 1080], [1512, 860], [1280, 720], [1024, 640], [2560, 1080]];

/** Page code: every piece of text with its place, and what overlaps, leaves the window or is too small. */
const TEXTS = `(() => {
  const W = innerWidth, H = innerHeight, out = [];
  const parts = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const e = n.parentElement, t = n.data.replace(/\\s+/g, ' ').trim();
    if (!t || /^(SCRIPT|STYLE|TITLE)$/i.test(e.tagName) || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if (e.closest('.sr-only') || (() => { for (let x = e; x; x = x.parentElement) if (getComputedStyle(x).clipPath === 'inset(50%)') return true; })()) continue; // for screen readers only
    let o = 1; for (let x = e; x; x = x.parentElement) o *= Number(getComputedStyle(x).opacity) * (x.getAttribute?.('opacity') == null ? 1 : Number(getComputedStyle(x).opacity) < 1 ? 1 : Number(x.getAttribute('opacity')));
    if (o < 0.12) continue;
    const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect();
    if (r.width < 3) continue;
    const k = (r.height - (r.height * 0.42)) / 2;
    parts.push({ t, box: [r.left, r.top + k * 0.9, r.right, r.bottom - k * 0.9], size: r.height / 1.25 });
  }
  const bad = /undefined|NaN|\\bnull\\b|Infinity|\\[object/;
  for (const p of parts) {
    if (bad.test(p.t)) out.push('it says "' + p.t.slice(0, 40) + '"');
    if (p.box[2] > W + 3 || p.box[0] < -3 || p.box[3] > H + 3 || p.box[1] < -3) out.push('"' + p.t.slice(0, 40) + '" leaves the screen');
    if (W >= 1500 && p.size < H * 0.02 && p.t.length > 2) out.push('"' + p.t.slice(0, 40) + '" is only ' + Math.round(p.size) + ' px high');
  }
  parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => { const x = Math.min(a.box[2], b.box[2]) - Math.max(a.box[0], b.box[0]), y = Math.min(a.box[3], b.box[3]) - Math.max(a.box[1], b.box[1]); if (x > 4 && y > 4) out.push('"' + a.t.slice(0, 30) + '" and "' + b.t.slice(0, 30) + '" overlap'); }));
  if (document.documentElement.scrollHeight > H * 1.02 && !document.querySelector('body > svg')) out.push('the page is ' + (document.documentElement.scrollHeight / H).toFixed(2) + ' windows tall');
  return [...new Set(out)];
})()`;

/** The same drawing module with another list of lifts in it. */
async function withLifts(file, lifts, n) {
  const text = readFileSync(file, 'utf8');
  if (!/export const LIFTS = \[[\s\S]*?\n\];/.test(text)) throw new Error(`${basename(file)} has no "export const LIFTS = [ … ];"`);
  const copy = join(dirname(file), `.strain-${process.pid}-${n}.mjs`);
  writeFileSync(copy, text.replace(/export const LIFTS = \[[\s\S]*?\n\];/, () => `export const LIFTS = ${JSON.stringify(lifts)};`));
  try { return await import(pathToFileURL(copy).href); } finally { rmSync(copy, { force: true }); }
}

/** Wait until words stand on the screen at full strength and stay put. A picture taken before that is empty, and an empty picture has no faults. */
async function drawn(p, limit) {
  const look = `(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), out = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) { const e = n.parentElement; if (!n.data.trim() || /^(SCRIPT|STYLE|TITLE)$/i.test(e.tagName) || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      let o = 1; for (let x = e; x; x = x.parentElement) o *= Number(getComputedStyle(x).opacity); if (o < 0.9) continue;
      const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(); if (r.width > 3 && r.bottom > 0 && r.top < innerHeight) out.push([Math.round(r.left / 8), Math.round(r.top / 8)]); }
    return out.length && !document.querySelector('.live-wait') ? JSON.stringify(out) : ''; })()`;
  let before = '';
  for (const end = Date.now() + limit; Date.now() < end;) {
    const now = await p.evaluate(look);
    if (now && now === before) return true;
    before = now;
    await new Promise((ok) => setTimeout(ok, limit > 5000 ? 400 : 60));
  }
  return !!before; // it never stands still, but it is there
}

/** The lifts of the day those frozen pages rehearse, with the names as long as they really are. */
const LIFTS_OF_THE_DAY = ['Goblet squat', 'Chest-supported row (incline bench)', 'Dumbbell hip thrust (back on the bench)', 'Lying leg curl (bench attachment)', 'Incline dumbbell press'];

/** A page of the real app frozen at a moment (quick-picks/tv, `window.liveSpec`), at other moments: early, late, the last seconds, another lift. */
const moments = (html) => {
  const m = html.match(/window\.liveSpec = (\{.*?\}); /);
  if (!m) return [];
  const spec = JSON.parse(m[1]), at = (more) => html.replace(m[0], () => `window.liveSpec = ${JSON.stringify({ ...spec, at: { ...spec.at, ...more } })}; `);
  const others = [...new Set(LIFTS_OF_THE_DAY)].filter((l) => l !== spec.at.lift).map((lift, i) => [`lift-${i + 1}`, lift, { lift }]);
  return [...spec.at.screen === 'rest' ? [['just-begun', 'the rest has just begun', { left: spec.at.restSec }], ['last-seconds', 'three seconds left', { left: 3 }]] : [], ...others]
    .map(([id, what, more]) => ({ id, what, screen: spec.at.screen, html: at(more) }));
};

/** Chrome with 3D by the processor: launch() turns the graphics card off, and takes one path, so the switches go into a small script. */
function withDepth(chrome) {
  const file = join(tmpdir(), `chrome-3d-${process.pid}.sh`);
  writeFileSync(file, `#!/bin/sh\nexec "${chrome}" --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist "$@"\n`, { mode: 0o755 });
  return file;
}

async function main(argv) {
  const opt = (f, d) => { const i = argv.indexOf(f); return i < 0 ? d : argv.splice(i, 2)[1]; };
  const out = resolve(opt('--out', '/tmp/draft')), lifts = opt('--lifts'), fn = opt('--fn', 'A'), t = Number(opt('--t', 12));
  const deep = argv.includes('--3d') && argv.splice(argv.indexOf('--3d'), 1).length > 0;
  mkdirSync(out, { recursive: true });
  const jobs = []; // {name, what, html, size, eyes}
  if (lifts) {
    let n = 0;
    for (const [id, d] of Object.entries(DAYS)) {
      try { jobs.push({ name: `${fn}-${id}`, what: d.what, html: `<body style="margin:0">${(await withLifts(resolve(lifts), d.lifts, n++))[fn](t)}</body>`, size: SIZES[0] }); } catch (e) { jobs.push({ name: `${fn}-${id}`, what: d.what, broken: `it breaks: ${e.message.slice(0, 120)}` }); }
    }
  }
  for (const f of argv) {
    const html = readFileSync(resolve(f), 'utf8'), name = basename(f, '.html');
    for (const size of deep ? SIZES.slice(0, 1) : SIZES) jobs.push({ name: `${name}-${size.join('x')}`, what: `${size.join(' by ')}`, html, size });
    if (!deep) for (const m of moments(html)) jobs.push({ name: `${name}-${m.id}`, what: m.what, html: m.html, screen: m.screen, size: SIZES[0] });
    if (!deep) for (const eyes of ['deuteranopia', 'achromatopsia']) jobs.push({ name: `${name}-${eyes}`, what: eyes === 'deuteranopia' ? 'can\'t tell red from green (look at it)' : 'no color (look at it)', html, size: SIZES[0], eyes });
  }
  const browser = await launch(deep ? withDepth(findChrome()) : findChrome());
  const c = await Cdp.open(browser.ws);
  let bad = 0;
  try {
    for (const j of jobs) {
      let found = j.broken ? [j.broken] : [];
      if (!j.broken) {
        const p = await c.page(null);
        await p.send('Emulation.setDeviceMetricsOverride', { width: j.size[0], height: j.size[1], deviceScaleFactor: 1, mobile: false });
        if (j.eyes) await p.send('Emulation.setEmulatedVisionDeficiency', { type: j.eyes });
        const { frameTree } = await p.send('Page.getFrameTree');
        await p.send('Page.setDocumentContent', { frameId: frameTree.frame.id, html: j.html });
        found = await drawn(p, deep ? 90000 : argv.length ? 20000 : 3000) ? await p.evaluate(TEXTS) : ['nothing to read on the screen, even after waiting'];
        if (j.screen && await p.evaluate(`document.getElementById('summary')?.checkVisibility() === true`)) found = ['never got to this moment: it ran on to the end']; // the page's own words for it are not faults
        writeFileSync(join(out, `${j.name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
      }
      bad += found.length;
      console.log(`${found.length ? '✗' : '✓'} ${j.name}: ${j.what}`);
      for (const f of found.slice(0, 6)) console.log(`    ${f}`);
      if (found.length > 6) console.log(`    and ${found.length - 6} more`);
    }
  } finally { await browser.stop(); }
  return bad;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).then((n) => process.exit(n ? 1 : 0), (e) => { console.error(e.message); process.exit(2); });
