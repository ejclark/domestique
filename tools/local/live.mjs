#!/usr/bin/env node
/**
 * The app's real screen, running at one moment of a workout, as one file for the big screen (docs/picks/README.md, "A live scene").
 *
 *   node tools/local/live.mjs "<few words>" "<question>" --at "rest, goblet squat, 0:58" [--root checkout] [--tweaks list.json] [--shot picture.png] [--out folder]
 *              "gym, <lift>, <second>": the 3D lifter, on a checkout that has him (src/lifter3d); live-gym.js says what can change
 *              "plates, 25, 52.5": the adjustable dumbbell changing its plates in the stand, same checkout (live-plates.js)
 *        --shot: also a picture of it with those tweaks, for a judge, and what the settled rules say of it
 *   node tools/local/live.mjs --code list.json [--root checkout]     a tweak list (what tv.do returns as "tweaks") as what to change in the app
 *        --at: "rest, <lift>, <time left>" or "set, <lift>, <rep>"; "set 2" picks a set; the first of that lift otherwise; "known": they have done it often, so nothing is taught
 *
 * Nothing is built or installed: the page's own styles, fonts and modules go in as they are, each module under its own name, and the
 * workout is a made-up one on a made-up clock (tools/rehearse/world.js). Every number the app names in capitals can be turned while it runs.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, normalize, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { MEASURE, RULES, broken } from './settled.mjs';
import { pack, steps, wrongAsk } from './tv.mjs';

const HERE = fileURLToPath(new URL('./', import.meta.url));
const ROOT = resolve(HERE, '../..');
/** A Saturday far away: made up, like the lifter. */
const CLOCK = Date.UTC(2035, 0, 6, 9);

/** "rest, goblet squat, set 2, 0:58" as the moment to go to. */
export function momentOf(said) {
  const [screen, lift, ...more] = String(said ?? '').split(',').map((s) => s.trim());
  if (screen === 'plates') {
    const [from, to] = [lift, more[0]].map(Number);
    if (!(from > 0 && to > 0) || more.length > 1) throw new Error('--at "plates, <pounds>, <pounds>"');
    return { screen, from, to };
  }
  if (screen === 'gym' && lift) {
    if (more.length > 1 || (more[0] && !/^\d+(\.\d+)?$/.test(more[0]))) throw new Error('--at "gym, <lift>, <second>"');
    return { screen, lift, sec: Number(more[0] ?? 0) };
  }
  if (!['rest', 'set'].includes(screen) || !lift) throw new Error('--at is "rest, <lift>, <time left>" or "set, <lift>, <rep>"');
  const m = { screen, lift, setSec: 32, restSec: 45 };
  for (const x of more) {
    const set = /^set (\d+)$/.exec(x);
    const time = /^(\d+):(\d\d)$/.exec(x);
    const rep = /^(?:rep )?(\d+)$/.exec(x);
    if (x === 'known') m.known = true;
    else if (set) m.set = Number(set[1]);
    else if (time && screen === 'rest') m.left = Number(time[1]) * 60 + Number(time[2]);
    else if (rep && screen === 'set') m.rep = Number(rep[1]);
    else throw new Error(`"${x}" says nothing here: a rest takes a time left like 0:58, a set takes a rep`);
  }
  return m;
}

const IMPORT = /((?:\bfrom|\bimport)\s*\(?\s*)(['"])(\.{1,2}\/[^'"]+)\2/g;
const NUMBER = /^(export )?const ([A-Z][A-Z0-9_]*) = (-?\d+(?:\.\d+)?);/gm;

/** What draws a part that can be left out, and what it answers then. */
const SWITCHED = [['wake', 'trail', '[]'], ['headband', 'headband', '{ behind: [], over: [] }']];
/** A module as it goes in: what it takes is asked for by name, and its own named numbers can be turned from outside. */
export function moduleText(path, text) {
  const uses = [];
  const body = text.split('\n').map((l) => (/^\s*(\*|\/\/|\/\*)/.test(l) ? l : l.replace(IMPORT, (all, before, q, spec) => { const p = normalize(join(dirname(path), spec)); uses.push(p); return `${before}${q}app/${p}${q}`; }))).join('\n');
  const paced = body.replace('const by = figureClock.frame(Date.now());', 'const by = figureClock.frame(Date.now()) * (globalThis.livePace ?? 1);'); // the lifter's own speed, the clock's left alone
  const lined = paced.replace(/^( *)if \(guide !== null\) P\.push\(\.\.\.guideLines\(move, j, guide, guideO\)\);/m, (all, pad) => `${all}\n${pad}else if (mode === 'demo' && t !== null && globalThis.liveLines) for (const [i, o] of globalThis.liveLines(t)) P.push(...guideLines(move, j, i, o));`); // the lines to hold (guides.js) while it moves
  const switched = SWITCHED.reduce((t, [name, part, none]) => t.replace(new RegExp(`^(export function ${name}\\([^\\n]*\\) \\{)$`, 'm'), `$1 if (globalThis.liveOff?.${part}) return ${none};`), lined);
  const file = path.replace(/^.*\//, '').replace(/\.js$/, '');
  const names = [];
  const loose = switched.replace(NUMBER, (all, out = '', name, n) => { names.push(name); return `${out ?? ''}let ${name} = ${n};`; });
  return { uses, text: names.length ? `${loose}\n;Object.assign(globalThis.liveNumbers ??= {}, { ${names.map((n) => `'${file}.${n}': { get: () => ${n}, set: (v) => { ${n} = v; } }`).join(', ')} });` : loose };
}

/** Every module the page's script needs, by its path from the root. */
export function modulesOf(root, first) {
  const all = {};
  const todo = [first];
  while (todo.length) {
    const path = todo.pop();
    if (all[path] !== undefined || !existsSync(join(root, path))) continue;
    const m = moduleText(path, readFileSync(join(root, path), 'utf8'));
    all[path] = m.text;
    todo.push(...m.uses);
  }
  return all;
}

const MIME = { svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const inline = (css, root) => css.replace(/url\((['"]?)(?!data:|#|https?:)([^'")]+)\1\)/g, (all, q, p) => { const f = join(root, p); return existsSync(f) ? `url(data:${MIME[p.split('.').pop()] ?? 'application/octet-stream'};base64,${readFileSync(f).toString('base64')})` : all; });

/** The app's letters, the Latin ones, kept beside the other temporary files after the first time. */
async function letters(href) {
  const kept = join(tmpdir(), 'domestique-live-letters.css');
  if (existsSync(kept)) return readFileSync(kept, 'utf8');
  const css = await (await fetch(href, { headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' } })).text();
  const faces = [...css.matchAll(/\/\* latin \*\/\s*(@font-face \{[^}]*\})/g)].map((m) => m[1]);
  const files = new Map();
  for (const f of faces) { const url = /url\((https:[^)]+)\)/.exec(f)[1]; if (!files.has(url)) files.set(url, Buffer.from(await (await fetch(url)).arrayBuffer()).toString('base64')); }
  const one = new Map(); // a file holds every weight: say so once
  for (const f of faces) { const url = /url\((https:[^)]+)\)/.exec(f)[1]; one.set(url, f.replace(/font-weight: \d+/, 'font-weight: 200 800').replace(url, `data:font/woff2;base64,${files.get(url)}`)); }
  const out = [...one.values()].join('\n');
  if (out) writeFileSync(kept, out);
  return out;
}

/** The day that has this lift, and the split it belongs to. */
async function dayWith(root, lift) {
  const { DAYS, SPLITS } = await import(pathToFileURL(join(root, 'src/strength/program.js')).href);
  const { EXERCISES } = await import(pathToFileURL(join(root, 'src/strength/library.js')).href);
  const ex = Object.values(EXERCISES).find((x) => x.name.toLowerCase() === lift.toLowerCase()) ?? Object.values(EXERCISES).find((x) => x.name.toLowerCase().includes(lift.toLowerCase()));
  if (!ex) throw new Error(`no lift is called ${lift}`);
  const order = [...SPLITS[4].days.map((d) => [d, 4]), ['easy', 4], ...SPLITS[3].days.map((d) => [d, 3])];
  const found = order.find(([d]) => DAYS[d].items.some((it) => it.ex === ex.id));
  if (!found) throw new Error(`${ex.name} is in no workout`);
  return { day: found[0], days: found[1], name: ex.name, items: DAYS[found[0]].items.map((it) => it.ex) };
}

/** What turns the packed modules into an import map, each under its own name. */
const unpacked = (modules) => `const all = await new Response(new Blob([Uint8Array.from(atob('${gzipSync(JSON.stringify(modules), { level: 9 }).toString('base64')}'), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  const map = document.createElement('script');
  map.type = 'importmap';
  map.textContent = JSON.stringify({ imports: Object.fromEntries(Object.entries(all).map(([p, t]) => ['app/' + p, URL.createObjectURL(new Blob([t], { type: 'text/javascript' }))])) });
  document.head.append(map);`;
const FAILED = "document.documentElement.classList.remove('live-wait'); console.error(e); parent.postMessage({ tv: 'mock', state: { failed: String(e?.message ?? e) } }, '*');";
const WAIT = 'html.live-wait { background: #040a16 } html.live-wait body { visibility: hidden } @keyframes live-in { from { opacity: 0.02 } } html:not(.live-wait) body { animation: live-in 0.6s ease-out }';
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
const own = (f) => safe(readFileSync(join(HERE, f), 'utf8'));

/** The 3D lifter in his gym, or his dumbbell alone. */
function gymPage({ root, at, tweaks }) {
  const dir = 'src/lifter3d';
  const plates = at.screen === 'plates';
  if (plates && !existsSync(join(root, dir, 'dial-bell.js'))) throw new Error(`${root} has no adjustable dumbbell (${dir}/dial-bell.js)`);
  if (!existsSync(join(root, dir, 'swing.js'))) throw new Error(`${root} has no 3D lifter with a swinging camera (${dir}/swing.js)`);
  const files = readdirSync(join(root, dir, 'lifts')).filter((f) => f.endsWith('.js')).map((f) => `${dir}/lifts/${f}`);
  const id = plates ? 'db-bench' : at.lift.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^(dumbbell-)?bench-press$/, 'db-bench');
  if (id !== 'db-bench' && !files.includes(`${dir}/lifts/${id}.js`)) throw new Error(`the 3D lifter doesn't know ${at.lift}`);
  const modules = Object.assign({}, ...['tools/lifter3d/lift-source.mjs', 'src/strength/library.js', ...readdirSync(join(root, dir)).filter((f) => f.endsWith('.js')).map((f) => `${dir}/${f}`), ...files].map((f) => modulesOf(root, f)));
  for (const [p, t] of Object.entries(modules)) modules[p] = t.replace(/(['"`])\/src\//g, '$1app/src/').replace(/import\(`\.\//g, `import(\`app/${dirname(p)}/`);
  const own3d = plates ? 'live-plates.js' : 'live-gym.js';
  for (const f of [own3d, ...(plates ? [] : ['live-watch.js'])]) modules[f] = readFileSync(join(HERE, f), 'utf8');
  const spec = { at: plates ? at : { ...at, lift: id }, tweaks, body: plates ? null : { info: JSON.parse(readFileSync(join(root, dir, 'body/body.json'), 'utf8')), bin: readFileSync(join(root, dir, 'body/body.bin')).toString('base64') } };
  return `<!doctype html><html class="live-wait"><head><meta charset="utf-8"><title>The 3D lifter</title><style>html,body{margin:0;height:100%;background:#04070e;overflow:hidden}canvas{display:block;width:100vw;height:100vh}${WAIT}</style>
<script>window.liveSpec = ${JSON.stringify(spec).replace(/</g, '\\u003c')};
${own('live-versions.js')}</script></head><body><canvas></canvas>
<script>(async () => { ${unpacked(modules)}
  const s = document.createElement('script'); s.type = 'module'; s.textContent = "import('app/${own3d}').catch((e) => { ${FAILED.replace(/"/g, '\\"')} })"; document.head.append(s);
})().catch((e) => { ${FAILED} });</script></body></html>`;
}

/** @param {{root?: string, at: object, tweaks?: object}} o @returns {Promise<string>} the whole page */
export async function livePage({ root = ROOT, at, tweaks = {} }) {
  if (at.screen === 'gym' || at.screen === 'plates') return gymPage({ root, at, tweaks });
  const day = await dayWith(root, at.lift);
  const html = readFileSync(join(root, 'strength.html'), 'utf8');
  const { world } = await import(pathToFileURL(join(root, 'tools/rehearse/world.js')).href);
  const DAY = 86400000;
  const store = { days: day.days, pick: day.day, pickAt: CLOCK, startAt: CLOCK - 60 * DAY, planAt: CLOCK - 60 * DAY, lifts: {}, usual: { at: CLOCK - 60 * DAY, weights: {} },
    sessions: at.known ? [2, 5, 8, 11].map((n) => ({ dayId: day.day, at: CLOCK - n * DAY, lifts: day.items.map((ex) => ({ ex, done: 3 })) })) : [] };
  const modules = modulesOf(root, 'src/strength/main.js');
  const fonts = await letters(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/.exec(html)[1]).catch(() => '');
  const css = [...html.matchAll(/<link rel="stylesheet" href="(?!https:)([^"]+)">/g)].map((m) => inline(readFileSync(join(root, m[1]), 'utf8'), root)).join('\n');
  const spec = { at: { ...at, lift: day.name }, tweaks };
  const head = `<style>${fonts}\n${css.replace(/<\/style/gi, '')}\n${WAIT}</style>
<meta name="coach-laptop" content="a scene">
<script>window.liveSpec = ${JSON.stringify(spec).replace(/</g, '\\u003c')}; document.documentElement.classList.add('live-wait'); document.documentElement.dataset.theme = 'night';
window.liveRules = { measure: () => ${MEASURE}, broken: (() => { const RULES = ${JSON.stringify(RULES)}; return ${broken.toString()}; })() };</script>
<script>${own('live-versions.js')}
${own('live-page.js')}</script>
<script>sessionStorage.setItem('rehearsal:clock', '${CLOCK}'); localStorage.setItem('domestique:strength:v2', ${JSON.stringify(JSON.stringify(store)).replace(/</g, '\\u003c')});
(${safe(world.toString())})({});
document.addEventListener('DOMContentLoaded', () => window.liveStart(async () => {
  ${unpacked(modules)}
  await new Promise((ok, no) => { const s = document.createElement('script'); s.type = 'module'; s.textContent = "import 'app/src/strength/main.js'; window.liveIn();"; window.liveIn = ok; s.onerror = () => no(new Error('the app did not start')); document.head.append(s); });
}).catch((e) => { ${FAILED} }));</script>`;
  return html.replace(/<link [^>]*>\s*(<!--.*?-->)?/g, '').replace(/<script[\s\S]*?<\/script>\s*(<!--.*?-->)?/g, '').replace(/<head[^>]*>/, (m) => `${m}\n${'\0'}`).replace('\0', () => head);
}

/** The same browser, drawing 3D without a graphics card. */
export function drawing3d(browser) {
  const chrome = join(tmpdir(), 'domestique-live-chrome.sh');
  writeFileSync(chrome, `#!/bin/bash\nfor a; do shift; [ "$a" = --disable-gpu ] || set -- "$@" "$a"; done\nexec '${browser}' --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist "$@"\n`, { mode: 0o755 });
  return chrome;
}
/** What it looks like, and what the settled rules say, on a screen of our own. */
export async function shoot(page, file, { root = ROOT, width = 1920, height = 1080 } = {}) {
  const { Cdp, findChrome, launch } = await import(pathToFileURL(join(root, 'tools/e2e/run.mjs')).href);
  if (!findChrome()) throw new Error('no Chrome found (set CHROME=/path/to/chrome)');
  const chrome = drawing3d(findChrome());
  const port = 20000 + Math.floor(Math.random() * 20000);
  const server = createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(page); });
  await new Promise((ok) => { server.listen(port, '127.0.0.1', ok); });
  const browser = await launch(chrome);
  const cdp = await Cdp.open(browser.ws);
  try {
    const p = await cdp.page(null);
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "addEventListener('message', (e) => { if (e.data?.tv === 'mock') (window.told ??= []).push(e.data.state); });" });
    await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await p.go(`http://localhost:${port}/`);
    await p.waitFor('window.told?.some((s) => s.ready || s.failed)', 'the moment');
    const state = await p.evaluate('window.told.find((s) => s.ready || s.failed)');
    if (state.failed) throw new Error(state.failed);
    await new Promise((ok) => { setTimeout(ok, 500); }); // the lifter fades in
    writeFileSync(file, Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    return state;
  } finally { await browser.stop(); server.close(); server.closeAllConnections(); }
}

const GYM = {
  camera: 'src/lifter3d/spots.js, main of this lift (near, side, high: its fit in swing)', first: 'src/lifter3d/spots.js, the seat of its first spot', second: 'src/lifter3d/spots.js, the seat of its second spot',
  hold: 'src/lifter3d/swing.js, PACE.hold', go: 'src/lifter3d/swing.js, PACE.go', back: 'src/lifter3d/swing.js, PACE.back', light: 'src/lifter3d/looks.js, times what the look has: all is exposure, edge the rims, fill the sky',
  look: 'src/lifter3d/looks.js, LOOK', green: 'times how hard the muscle works: work() of this lift', swing: 'whether the camera goes to its places', words: 'whether a line is shown', bells: 'the shape of the dumbbells',
};
/** The tweak list as what to change in the app: which rule, number or word, and where it is now. @param {Record<string, any>} tweaks */
export function asCode(tweaks, root = ROOT) {
  const page = readFileSync(join(HERE, 'live-page.js'), 'utf8');
  if (Object.keys(tweaks).some((k) => k in GYM)) {
    const places = { ...GYM, line: 'src/lifter3d/spots.js, the first line of each spot', colors: 'src/lifter3d/looks.js, body of the look', pace: 'the lift\'s beat (src/lifter3d/lifts/), this many times faster' };
    return Object.entries(tweaks).filter(([k]) => k in places).map(([k, x]) => `${k}: ${JSON.stringify(x)}  ${places[k]}`).join('\n');
  }
  const table = (n) => new Function('spec', `return ${new RegExp(`const ${n} = (\\{[^\\n]*\\});`).exec(page)[1]}`)({}); // the names live in one place, the page
  const [parts, colors, times] = ['PARTS', 'COLORS', 'TIMES'].map(table);
  const files = Object.keys(modulesOf(root, 'src/strength/main.js'));
  const out = [];
  for (const [k, x] of Object.entries(tweaks)) {
    if (k === 'pace') out.push(`the lifter moves at ${x} times the speed: the lift's own tempo, or the clock in src/strength/technique-ui.js`);
    else if (typeof x === 'number') {
      const [file, name] = (times[k] ?? k).split('.');
      const f = files.find((y) => y.endsWith(`/${file}.js`) && new RegExp(`^(export )?const ${name} = `, 'm').test(readFileSync(join(root, y), 'utf8')));
      const now = f && new RegExp(`^(?:export )?const ${name} = ([^;]+)`, 'm').exec(readFileSync(join(root, f), 'utf8'))[1];
      out.push(`${f ?? file}: const ${name} = ${x}; (now ${now})`);
    } else if (k === 'colors') for (const [c, v] of Object.entries(x)) out.push(`theme.css: ${(colors[c] ?? [c]).map((n) => `--${n}: ${v};`).join(' ')}`);
    else {
      const { text, ...looks } = x;
      if (Object.keys(looks).length) out.push(`${parts[k] ?? k} { ${Object.entries(looks).map(([n, v]) => `${n}: ${v}`).join('; ')} }  size and scale are times what it is now`);
      if (text !== undefined) out.push(`the words of ${parts[k] ?? k}: "${text}"`);
    }
  }
  return out.join('\n');
}

async function main(argv) {
  const rest = [...argv];
  const opt = (k) => { const i = rest.indexOf(k); return i < 0 ? undefined : rest.splice(i, 2)[1]; };
  const [root, out, said, tweaks, shot] = [resolve(opt('--root') ?? ROOT), resolve(opt('--out') ?? '.'), opt('--at'), opt('--tweaks'), opt('--shot')];
  const code = opt('--code');
  if (code) return asCode(JSON.parse(readFileSync(code, 'utf8')), root);
  if (!existsSync(join(root, 'strength.html'))) throw new Error(`${root} is no checkout of the app: --root says where one is`);
  const [name, ask] = rest;
  if (!name) throw new Error('live "<few words>" "<question>" --at "rest, goblet squat, 0:58"');
  const bad = wrongAsk(ask);
  if (bad) throw new Error(bad);
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!/[a-z]/.test(id)) throw new Error('a name needs a letter: numbers are the rounds');
  const page = await livePage({ root, at: momentOf(said), tweaks: tweaks ? JSON.parse(readFileSync(tweaks, 'utf8')) : {} });
  mkdirSync(out, { recursive: true });
  const html = join(out, `${id}.html`);
  writeFileSync(html, page);
  const file = join(out, `${id}.tv.json`);
  writeFileSync(file, pack({ ask, files: [html], opts: { id, name } }));
  const seen = shot ? await shoot(page, resolve(shot), { root }) : null;
  return `${steps({ file, id })}
Change it while it runs:  await tv.do({ tweak: ${/^(gym|plates)/.test(said) ? '{ camera: { round: 60, up: 20 } }' : '{ clock: { size: 0.8 } }'} })   back and forth:  await tv.do({ flip: true })   what can change:  await tv.do({ list: true })${seen ? `\nPicture: ${resolve(shot)}\nThe settled rules: ${seen.rules.length ? seen.rules.join(' | ') : 'all kept'}` : ''}`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  main(process.argv.slice(2)).then(console.log, (err) => { console.error(err.message); process.exit(1); });
}
