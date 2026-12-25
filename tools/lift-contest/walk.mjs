#!/usr/bin/env node
/**
 * Walks one contest entry through the same ten minutes as every other, and takes the same pictures.
 *
 *   node tools/lift-contest/walk.mjs <page folder under tools/lift-contest> --out /tmp/x/shots [--buttons] [--stage new|getting|seasoned] [--phone] [--all]
 *
 * --all does what the contest will do: voice and buttons only, on the big screen and an upright phone, new, getting there and
 * seasoned. Prints what breaks: a button that isn't there or is covered, scrolling, something cut off, unequal margins,
 * talk or sentences during a set. Needs Puppeteer (PUPPETEER=/tmp/pup by default) and its Chrome.
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

import { LIFT } from './content.js';

const CUES = new Set(Object.values(LIFT).flatMap((l) => l.cues)); // the one thing the coach may say mid-set
const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PUP = process.env.PUPPETEER ?? '/tmp/pup';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

export async function serve(root = ROOT) {
  const srv = createServer((req, res) => {
    let f = join(root, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close() };
}
export async function browser() {
  const { default: puppeteer } = await import(createRequire(join(PUP, 'x.js')).resolve('puppeteer'));
  return puppeteer.launch({ headless: true, args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-background-networking', '--disable-component-update', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'] });
}
const font = (n, x) => `@font-face{font-family:'${n}';font-weight:200 800;src:url(data:font/woff2;base64,${readFileSync(join(PUP, `node_modules/@fontsource-variable/${x}/files/${x}-latin-wght-normal.woff2`)).toString('base64')})}`;
/** The app's two typefaces, which the pages fetch from Google and this machine can't. */
export const FONTS = () => `addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(font('Space Grotesk', 'space-grotesk') + font('Manrope', 'manrope'))}; document.head.append(s); })`;
export const SIZE = { tv: { width: 1512, height: 860, deviceScaleFactor: 1 }, phone: { width: 412, height: 785, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true } };

/** What is wrong with the screen as it stands. Runs in the page. */
export const LOOK = () => {
  const bad = [];
  const [FIG, DONE] = ['svg.fig, svg.st-fig', '[data-do="done"], #done']; // a contest entry's, and the real page's (today.mjs)
  const D = document.documentElement;
  if (D.scrollHeight > innerHeight + 1) bad.push(`scrolls down ${D.scrollHeight - innerHeight}px`);
  if (D.scrollWidth > innerWidth + 1) bad.push(`scrolls sideways ${D.scrollWidth - innerWidth}px`);
  let l = innerWidth; let r = 0; let words = 0; let small = 99;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const boxes = [];
  const add = (b, name) => { if (b.width < 1 || b.height < 1) return; boxes.push([b, name]); l = Math.min(l, b.left); r = Math.max(r, b.right); if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) bad.push(`cut off: ${name}`); };
  while (walker.nextNode()) {
    const n = walker.currentNode; const e = n.parentElement;
    if (!n.textContent.trim() || e.closest('script,style,svg') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const own = e.getBoundingClientRect(); if (own.width <= 2 && own.height <= 2) continue; // words only a screen reader gets
    const range = document.createRange(); range.selectNodeContents(n);
    const b = range.getBoundingClientRect();
    if (b.width < 2) continue;
    add(b, `"${n.textContent.trim().slice(0, 24)}"`);
    words += n.textContent.trim().split(/\s+/).length;
    small = Math.min(small, parseFloat(getComputedStyle(e).fontSize));
  }
  for (const s of document.querySelectorAll('svg.fig, svg.st-fig')) if (s.checkVisibility()) add(s.getBoundingClientRect(), 'figure');
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const [a, x] = boxes[i]; const [b, y] = boxes[j];
    if (x === 'figure' || y === 'figure') continue;
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.height, b.height) * 0.3) bad.push(`printed over: ${x} and ${y}`);
  }
  const area = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility()).map((e) => { const b = e.getBoundingClientRect(); return Math.round(b.width * b.height); }).sort((a, b) => b - a)[0] ?? 0;
  if (area(DONE) > area(FIG) && area(FIG)) bad.push('Done is bigger than the figure');
  return { bad, words, small, left: Math.round(l), right: Math.round(innerWidth - r), fig: area(FIG), done: area(DONE) };
};

/** A contest page as something a lifter can watch, tap and talk to. */
async function openEntry(b, url, dir, { stage, voice, size }) {
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(`page error: ${e.message}`));
  await p.setViewport(SIZE[size]);
  await p.evaluateOnNewDocument(FONTS());
  await p.goto(`${url}tools/lift-contest/${dir}/?stage=${stage}&voice=${voice ? 1 : 0}&clock=manual`, { waitUntil: 'load' });
  await p.waitForFunction('window.contest');
  await p.evaluate("Promise.all([document.fonts.load(\"700 20px 'Space Grotesk'\"), document.fonts.load('600 20px Manrope')]).then(() => 1)");
  const find = (sel) => p.evaluate((s) => { for (const e of document.querySelectorAll(s)) { const r = e.getBoundingClientRect(); if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || r.width < 2 || e.disabled) continue; const x = r.x + r.width / 2; const y = r.y + r.height / 2; const t = document.elementFromPoint(x, y); if (t === e || e.contains(t)) return { x, y, w: r.width, h: r.height }; } return null; }, sel);
  return {
    errs,
    state: () => p.evaluate(() => { const v = contest.view(); return { phase: v.phase, i: v.i, s: v.inPhase, rep: v.rep, dir: v.dir, ask: v.askLeft, choice: v.choice, waiting: v.waiting, needs: v.needsReady, noted: v.readyNoted, learnAt: v.learnAt, t: v.elapsed, says: contest.w.says.length }; }),
    wait: (ms) => p.evaluate((n) => contest.advance(n), ms),
    says: () => p.evaluate(() => contest.w.says),
    /** Press a button by what it does; one tap may open the place it lives in (data-open="show end"). */
    async tap(what, n) {
      const sel = `[data-do="${what}"]${n == null ? '' : `[data-n="${n}"]`}`;
      let at = await find(sel); let taps = 1;
      if (!at) { const o = await find(`[data-open~="${what}"]`); if (o) { await p.mouse.click(o.x, o.y); taps = 2; at = await find(sel); } }
      if (!at) return `no button for "${what}"`;
      await p.mouse.click(at.x, at.y);
      if (Math.min(at.w, at.h) < 40) errs.push(`button "${what}" is only ${Math.round(at.w)}x${Math.round(at.h)}`);
      return taps === 2 ? `"${what}" took two taps` : null;
    },
    hear: (t) => p.evaluate((x) => contest.hear(x), t),
    look: () => p.evaluate(LOOK),
    shot: async (path) => { await new Promise((r) => setTimeout(r, 120)); await p.screenshot({ path }); },
    close: () => p.close(),
  };
}

/** The pictures every entry gets: name, set index, phase, when. Times are seconds into the phase; rep/dir a place in the set. */
export const FRAMES = [
  ['01a', 0, 'setup', 3], ['01b', 0, 'setup', 12], ['01c', 0, 'setup', 22],
  ['02a', 0, 'learn', 1.5, 0], ['02b', 0, 'learn', 1.5, 1], ['02c', 0, 'learn', 1.5, 2],
  ['03a', 0, 'count', 1.2], ['03b', 0, 'set', 0, null, 1, 'bottom'], ['03c', 0, 'set', 0, null, 4, 'up'],
  ['04a', 0, 'set', 0, null, 13, 'down'], ['04b', 0, 'finished', 0.8], ['04c', 0, 'finished', 2.6],
  ['05a', 0, 'rest', 3], ['05b', 0, 'rest', 15], ['05c', 0, 'rest', 24], ['06a', 0, 'rest', 38],
  ['06b', 2, 'set', 0, null, 6, 'down'], ['06c', 2, 'finished', 2],
  ['07a', 2, 'rest', 4], ['07b', 2, 'rest', 20], ['07c', 2, 'rest', 60], ['08a', 2, 'rest', 100], ['08b', 2, 'rest', 205], ['08c', 2, 'rest', 218],
  ['09a', 3, 'learn', 1.5, 0], ['09b', 3, 'learn', 1.5, 1], ['09c', 3, 'learn', 1.5, 3],
  ['10a', 3, 'count', 1.2], ['10b', 3, 'set', 0, null, 1, 'bottom'], ['10c', 3, 'set', 0, null, 5, 'up'],
  ['11a', 3, 'rest', 4], ['11b', 3, 'rest', 20], ['11c', 3, 'rest', 48],
  ['12a', 4, 'set', 0, null, 3, 'bottom'], ['12b', 4, 'rest', 20], ['12c', 4, 'rest', 40],
  ['13a', 5, 'set', 0, null, 8, 'up'], ['13b', 5, 'finished', 1.5], ['13c', 5, 'end', 2],
];

/**
 * The lifter: gets set in 26 s, stops when the count does, answers "two", asks one question by voice, is gone too long
 * before the bench press, takes shorter rests, and is ready early for the second weight.
 */
export async function walk(page, { voice, out, frames = FRAMES }) {
  mkdirSync(out, { recursive: true });
  const report = { problems: [], frames: {}, did: [], says: [] };
  const did = new Set();
  const say = async (st, line, what, n) => {
    const key = `${st.phase}${st.i}${what}${n ?? ''}`;
    if (did.has(key)) return;
    did.add(key);
    report.did.push({ t: st.t, what: voice ? `says "${line}"` : `taps ${what}${n == null ? '' : ` ${n}`}` });
    if (voice) return page.hear(line);
    const r = await page.tap(what, n);
    if (r) report.problems.push(`${r} (set ${st.i + 1}, ${st.phase}, ${Math.round(st.s)} s)`);
  };
  const todo = [...frames];
  let quiet = 0;
  for (let k = 0; k < 6000; k++) {
    const st = await page.state();
    for (let n = 0; n < todo.length; n++) {
      const [name, i, phase, s, learnAt, rep, dir] = todo[n];
      if (st.i !== i || st.phase !== phase) continue;
      if (learnAt != null && st.learnAt !== learnAt) continue;
      if (rep != null ? !(st.rep === rep && st.dir === dir) : st.s < s) continue;
      todo.splice(n, 1); n -= 1;
      await page.shot(`${out}/${name}.png`);
      const look = await page.look();
      report.frames[name] = { t: st.t, ...look };
      for (const b of look.bad) report.problems.push(`${name}: ${b}`);
      if (Math.min(look.left, look.right) < 14 || look.right < look.left - 6) report.problems.push(`${name}: margins ${look.left} left, ${look.right} right`);
      if (phase === 'set' && look.words > 14) report.problems.push(`${name}: ${look.words} words on screen during a set`);
    }
    if (st.phase === 'end' && st.s > 4) break;
    const { phase, i, s } = st;
    if (phase === 'setup' && s >= 26) await say(st, 'coach, ready', 'ready');
    if (phase === 'finished' && s >= 3) await say(st, 'coach, done', 'done');
    if (phase === 'set' && page.counts === false && s >= st.reps * 4 + 3) await say(st, 'coach, done', 'done');
    if (phase === 'rest') {
      if (s >= 8 && st.ask) await say(st, 'coach, two', 'left', 2);
      if (i === 0 && s >= 17) { if (voice) await say(st, 'coach, how deep do I go?', 'ask'); }
      if (i === 2 && s >= 30 && s < 40 && !voice) await say(st, 'coach, show me', 'show');
      if (st.choice && s >= 210) await say(st, 'coach, shorter rests', 'shorter');
      if (st.needs && s >= (i === 2 ? 230 : 50)) await say(st, 'coach, ready', 'ready');
      if (st.waiting && s >= (i === 2 ? 236 : 63) && page.counts === false) await say({ ...st, phase: 'again' }, 'coach, ready', 'ready');
    }
    await page.wait(phase === 'set' || phase === 'count' ? 200 : 500);
    quiet += 1;
  }
  report.says = await page.says();
  for (const x of report.says) if (x.phase === 'set' && /[a-z]+ [a-z]+ [a-z]+/i.test(x.text) && !CUES.has(x.text.replace(/[.!]$/, ''))) report.problems.push(`talks during a set: "${x.text}"`);
  if (!voice && report.says.length) report.problems.push('speaks with the voice off');
  const missing = todo.filter(([, , phase]) => phase !== 'learn').map(([n]) => n);
  if (missing.length) report.problems.push(`never reached: ${missing.join(' ')}`);
  report.problems.push(...new Set(page.errs));
  report.problems = [...new Set(report.problems)];
  writeFileSync(`${out}/walk.json`, JSON.stringify(report, null, 1));
  return report;
}

const SOME = (...names) => FRAMES.filter(([n]) => names.includes(n));
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const flag = (n) => a.includes(`--${n}`);
  const val = (n, d) => (a.includes(`--${n}`) ? a[a.indexOf(`--${n}`) + 1] : d);
  const dir = a[0];
  const out = val('out', `/tmp/lift-contest-${dir}`);
  const srv = await serve();
  const few = SOME('01b', '03c', '05b', '05c', '07b', '08c', '10c', '11b');
  const runs = flag('all')
    ? [['voice', { voice: true }], ['buttons', { voice: false }], ['phone', { voice: true, size: 'phone' }], ['phone-buttons', { voice: false, size: 'phone' }], ['getting', { voice: true, stage: 'getting', frames: few }], ['seasoned', { voice: true, stage: 'seasoned', frames: few }]]
    : [[val('name', 'one'), { voice: !flag('buttons'), size: flag('phone') ? 'phone' : 'tv', stage: val('stage', 'new') }]];
  let bad = 0;
  await Promise.all(runs.map(async ([name, { voice, size = 'tv', stage = 'new', frames }]) => {
    const b = await browser(); // one each: Chrome slows a page that isn't in front
    const page = await openEntry(b, srv.url, dir, { stage, voice, size });
    const r = await walk(page, { voice, out: `${out}/${name}`, frames });
    bad += r.problems.length;
    console.log(`${name}: ${Object.keys(r.frames).length} pictures, ${r.says.length} lines said, ${r.problems.length ? `${r.problems.length} problems\n  ${r.problems.join('\n  ')}` : 'nothing wrong'}`);
    await b.close();
  }));
  console.log(`Pictures: ${out}/<run>/<name>.png, and walk.json beside them.`);
  srv.close();
  process.exit(bad ? 1 : 0);
}
