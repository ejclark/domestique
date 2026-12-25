#!/usr/bin/env node
/**
 * Walks the real lifting page (strength.html) through the contest's ten minutes, with the contest's own lifter and
 * pictures (walk.mjs), so today's screen and a newer one can be compared with the rivals.
 *
 *   node tools/lift-contest/today.mjs --root <a clean checkout> --out /tmp/x/shots [--only voice,phone]
 *
 * What it changes in the page as it is served, and nothing else: the easy day is cut to squat 3 x 13 and dumbbell bench
 * 8 lb x 8, then 2 x 10 at 20 lb; the page carries the laptop's mark, so it is spoken to with "coach" first; the
 * microphone, the coach's thinking and the clock are stand-ins. The page has no "finished" of its own: the lifter counts,
 * so it is taken to begin when the reps are done at the figure's pace.
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { harnessSource, AWAKE } from '../pixel-eval/harness.mjs';
import { EPOCH } from '../pixel-eval/shoot.mjs';
import { walk, browser, FONTS, SIZE, LOOK, FRAMES } from './walk.mjs';
import { ANSWERS, STEPS } from './content.js';

/** Where the page keeps things. A newer page with other ids changes only this table. */
const AT = {
  live: 'live', screens: { ready: 'setup', count: 'count', set: 'set', finished: 'finished', rest: 'rest', checkin: 'rest', done: 'end' },
  summary: 'summary', ask: 'ask', wait: 'wait', clock: 'clock', target: 'target', go: 'go',
  tap: {
    ready: ['#done', '#skip'], done: ['#done'], left: ['#rir-row button:nth-child({n+1})'], show: ['#how'], end: ['#finish'], mic: ['#buddy-mic'],
    shorter: ['#shorter', '[data-do="shorter"]'], keep: ['#keep', '[data-do="keep"]'],
  },
  sheet: 'tech', sheetClose: '#tech-close',
};

/** The served files that are changed on the way out: [file, find, put]. A miss stops the walk. */
const CHANGES = [
  ['src/strength/program.js', /S\('bodyweight-squat', 3, 10, 15, 0\), S\('db-bench', 3, 8, 12, 20, \{ warm: 8 \}\),[\s\S]*?\n\] \};/, "S('bodyweight-squat', 3, 10, 15, 0), S('db-bench', 2, 8, 12, 20, { warm: 8 }),\n] };"],
  ['src/strength/planner.js', /set: 1, of: 1, reps: 10, weight: it\.warm/, 'set: 1, of: 1, reps: 8, weight: it.warm'],
  ['strength.html', /<head>/, '<head><meta name="coach-laptop" content="made-up">'],
];

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
async function serve(root) {
  const srv = createServer((req, res) => {
    const name = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '');
    const f = join(root, name);
    if (!existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404).end(); return; }
    let body = readFileSync(f);
    for (const [file, find, put] of CHANGES) if (file === name) { const t = String(body); if (!find.test(t)) throw new Error(`nothing to change in ${file}`); body = t.replace(find, put); }
    res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }).end(body);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { url: `http://localhost:${srv.address().port}/`, close: () => srv.close() };
}

/** A microphone that hears what it is told, and a coach's mind that answers after 2.5 s: a question as in the contest, "two left" as the page itself does. */
const STAND_INS = `(() => {
  const recs = [];
  window.SpeechRecognition = window.webkitSpeechRecognition = class { constructor() { recs.push(this); } start() { this.onstart?.({}); } abort() {} stop() {} };
  window.__hear = (words) => recs.at(-1)?.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: words, confidence: 0.9 }], { isFinal: true })] });
  const answers = [${ANSWERS.map(([re, a]) => `[${re}, ${JSON.stringify(a)}]`).join(',')}];
  const real = window.fetch.bind(window);
  window.fetch = (url, o) => {
    if (String(url).includes('/local/coach')) return new Promise((r) => setTimeout(() => {
      const { said } = JSON.parse(o.body);
      r({ ok: true, status: 200, json: async () => ({ text: JSON.stringify({ say: /\\bleft\\b/.test(said) ? '2 left. Got it.' : answers.find(([re]) => re.test(said))[1] }) }) });
    }, 2500));
    if (/^https?:/.test(String(url)) && !String(url).startsWith(location.origin)) return new Promise(() => {});
    return real(url, o);
  };
})();`;

const REP = 4; // seconds, the figure's own pace on this page
/** The real page as something a lifter can watch, tap and talk to: the same shape as a contest entry in walk.mjs. */
async function openPage(b, url, { voice, size, sessions = [] }) {
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(`page error: ${e.message}`));
  await p.setViewport(SIZE[size]);
  await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }, { name: 'prefers-reduced-motion', value: 'no-preference' }]);
  const store = JSON.stringify({ buddy: voice, gearSeen: true, startAt: EPOCH - 6 * 7 * 864e5, sessions });
  await p.evaluateOnNewDocument(harnessSource({ epoch: EPOCH, storage: { 'domestique:strength:v2': store } }));
  await p.evaluateOnNewDocument(AWAKE);
  await p.evaluateOnNewDocument(STAND_INS);
  await p.evaluateOnNewDocument(FONTS());
  await p.goto(`${url}strength.html?day=easy`, { waitUntil: 'load' });
  await p.waitForFunction("document.documentElement.dataset.ready === 'strength'");
  await p.evaluate("Promise.all([document.fonts.load(\"700 20px 'Space Grotesk'\"), document.fonts.load('600 20px Manrope')]).then(() => 1)");
  const t0 = await p.evaluate('(__px.hold(), window.__said = [], window.__t = () => Date.now(), speechSynthesis.speak = ((f) => (u) => { __said.push({ text: String(u.text), at: Date.now() }); f.call(speechSynthesis, u); })(speechSynthesis.speak), Date.now())');
  await p.evaluate("document.getElementById('start').click()");
  const steps = STEPS;
  let i = 0; let last = 'setup'; let since = t0; let entered = 0; let lastDone = 0; let repAt = t0;
  const spoken = [];
  const click = async (sel) => {
    const at = await p.evaluate((s) => { for (const e of document.querySelectorAll(s)) { const r = e.getBoundingClientRect(); if (!e.checkVisibility() || r.width < 2 || e.disabled) continue; const x = r.x + r.width / 2; const y = r.y + r.height / 2; const t = document.elementFromPoint(x, y); if (t === e || e.contains(t)) return { x, y, w: r.width, h: r.height }; } return null; }, sel);
    if (at) await p.mouse.click(at.x, at.y);
    return at;
  };
  return {
    errs,
    async state() {
      const v = await p.evaluate((A) => {
        const $ = (id) => document.getElementById(id);
        const up = (id) => Boolean($(id) && !$(id).hidden && $(id).getClientRects().length);
        const words = (id) => (up(id) ? $(id).textContent : '');
        return { label: words('label'), target: words('target'), lead: up('count-in'), now: Date.now(), screen: up(A.summary) ? 'done' : $(A.live).dataset.screen, ask: up(A.ask), wait: words(A.wait), clock: words(A.clock), shorter: A.tap.shorter.some((s) => document.querySelector(s)?.checkVisibility()), said: __said.splice(0) };
      }, AT);
      // a page that counts: "First rep in 8", then 3 2 1 over the figure, then "4 of 13 reps", then the target reached
      let phase = AT.screens[v.screen] ?? v.screen;
      const counts = phase === 'set' && /first rep in|with me|\d+\s*of \d+ reps/i.test(`${v.label} ${v.target}`);
      const done = counts ? Number(/^(\d+)\s*of/.exec(v.target.trim())?.[1] ?? 0) : 0;
      if (counts && v.lead) phase = 'count';
      else if (counts && /first rep in/i.test(v.label)) phase = 'watch';
      else if (counts && done >= steps[Math.max(0, entered - 1)].reps) phase = 'finished';
      if (done !== lastDone) { lastDone = done; repAt = v.now; }
      if (phase !== last) { if (['watch', 'count', 'set'].includes(phase) && !['watch', 'count', 'set'].includes(last)) entered += 1; last = phase; since = v.now; }
      i = Math.max(0, entered - 1);
      const s = (v.now - since) / 1000;
      for (const x of v.said) spoken.push({ text: x.text, from: x.at - t0, phase });
      const out = { phase, i, s, rep: 0, dir: null, ask: v.ask, choice: v.shorter, waiting: false, needs: phase === 'rest' && /ready/i.test(v.wait), noted: false, learnAt: null, t: (v.now - t0) / 1000, reps: steps[i].reps };
      if (phase === 'set' && counts) {
        const r = (v.now - Math.max(repAt, since)) / 1000;
        Object.assign(out, { rep: done + 1, dir: r < 2 ? 'down' : r < 2.5 ? 'bottom' : r < 3.5 ? 'up' : 'top' });
      } else if (phase === 'set') {
        const own = Object.values(AT.screens).includes('finished') && v.screen === 'finished';
        const r = s % REP;
        Object.assign(out, { rep: Math.floor(s / REP) + 1, dir: r < 2 ? 'down' : r < 2.5 ? 'bottom' : r < 3.5 ? 'up' : 'top' });
        if (!own && s >= steps[i].reps * REP) Object.assign(out, { phase: 'finished', s: s - steps[i].reps * REP });
      }
      return out;
    },
    wait: (ms) => p.evaluate((n) => __px.advance(n), ms),
    says: () => spoken,
    async tap(what, n) {
      const open = await p.evaluate((A) => Boolean(document.getElementById(A.sheet)?.checkVisibility()), AT);
      if (open && what !== 'show') await click(AT.sheetClose);
      for (const s of AT.tap[what] ?? []) { const at = await click(s.replace('{n+1}', n + 1)); if (at) return Math.min(at.w, at.h) < 40 ? `button "${what}" is only ${Math.round(at.w)}x${Math.round(at.h)}` : null; }
      return `no button for "${what}"`;
    },
    hear: (t) => p.evaluate((x) => __hear(x), t.replace(/^(coach, \w+)$/, (m) => (/two$/.test(m) ? `${m} left` : m))), // a bare number needs "left" here
    look: () => p.evaluate(LOOK),
    shot: async (path) => { await new Promise((r) => setTimeout(r, 80)); await p.screenshot({ path }); },
    close: () => p.close(),
  };
}

/** Lifts done before, for a page that teaches less once a lift is known. Today's page takes no notice of it. */
const past = (n) => Array.from({ length: n }, (_, k) => ({ at: EPOCH - (n - k) * 3 * 864e5, dayId: 'easy', name: 'Easy day', minutes: 12, setsDone: 5, coached: true, lifts: ['bodyweight-squat', 'db-bench'].map((ex) => ({ ex, sets: [{ reps: 13, weight: ex === 'db-bench' ? 20 : 0, rir: 2 }] })) }));

const a = process.argv.slice(2);
const val = (n, d) => (a.includes(`--${n}`) ? a[a.indexOf(`--${n}`) + 1] : d);
const root = val('root', fileURLToPath(new URL('../..', import.meta.url)));
const out = val('out', '/tmp/lift-contest-today');
const only = val('only', '')?.split(',').filter(Boolean);
// no count-in here: the moment the set starts stands in for it
const frames = FRAMES.map((f) => (f[2] === 'count' ? [f[0], f[1], root.includes('/a') ? 'count' : 'set', root.includes('/a') ? 1.2 : 0.4] : f));
const few = frames.filter(([n]) => ['01b', '03c', '05b', '05c', '07b', '08c', '10c', '11b'].includes(n));
const RUNS = [['voice', { voice: true }], ['buttons', { voice: false }], ['phone', { voice: true, size: 'phone' }], ['getting', { voice: true, sessions: past(2), frames: few }], ['seasoned', { voice: true, sessions: past(8), frames: few }]];
const srv = await serve(root);
await Promise.all(RUNS.filter(([n]) => !only.length || only.includes(n)).map(async ([name, { voice, size = 'tv', sessions, frames: f = frames }]) => {
  const b = await browser();
  const page = await openPage(b, srv.url, { voice, size, sessions });
  const r = await walk(page, { voice, out: `${out}/${name}`, frames: f });
  console.log(`${name}: ${Object.keys(r.frames).length} pictures, ${r.says.length} lines said, ${r.problems.length} problems\n  ${r.problems.join('\n  ')}`);
  await b.close();
}));
srv.close();
process.exit(0);
