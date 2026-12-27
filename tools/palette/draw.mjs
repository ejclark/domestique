#!/usr/bin/env node
/**
 * A color look of looks.json on the real lifting screens. The page is copied, the copy's tokens and its 3D room take the look's colors, and
 * the copy is photographed: mid-set, in a rest, and the finish page after a whole workout. The app itself is never touched. Made-up lifter only.
 * Runs on GitHub's machine (docs/look.md):
 *   node tools/look/ask.mjs run tools/palette/draw.mjs --look lights-on --out "{out}" --camera --ref <commit with the page> --from <this branch>
 * Leaves <look>/<screen>.png and <look>/key.png: the look's name, what each color means, and the same colors beside a ride's.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = fileURLToPath(new URL('../../', import.meta.url));
const { looks } = JSON.parse(readFileSync(new URL('./looks.json', import.meta.url), 'utf8'));
/** The eight lifts of the finish page. */
const LIFTS = ['split-squat', 'row', 'db-bench', 'rdl', 'leg-extension', 'ez-curl', 'lateral-raise', 'band-pull-apart'];
/** Which walk of the critic's camera passes each screen, and its name there. */
const SCREENS = { 'later-sets': ['bench-lifting', 'side-lifting'], 'set-moments': ['moment-nearly'], 'later-rests': ['to-row-cue-1', 'to-row-cue-2', 'to-bench-cue-1', 'to-bench-cue-2', 'to-curl-cue-1'], 'recap-': [/^recap-(full|whole|all)[a-z-]*$/] };

/** The look as the page's own tokens. "Finished" and "press first" part here: today both are lime. @param {object} l */
export const tokens = (l) => `
:root, :root[data-theme="night"], :root[data-theme="day"] {
  --bg: ${l.bg}; --panel: ${l.panel}e0; --panel-solid: ${l.panel}; --edge: rgba(${l.line}, 0.12); --rule: rgba(${l.line}, 0.24); --track: rgba(${l.line}, 0.15);
  --text: ${l.text}; --strong: ${l.strong}; --muted: ${l.muted}; --on-accent: ${l.bg}; --shade: #000000;
  --ok: ${l.finished}; --done-paint: ${l.finished}; --done-ink: ${l.finished}; --go: ${l.press}; --on-go: ${l.onPress};
  --accent: ${l.work}; --mark-cyan: ${l.work}; --cue: ${l.work}; --mark-lime: ${l.strong}; --fig-work: ${l.work};
  --warn: ${l.warn}; --bad: ${l.warn}; --mood-strength: ${l.strong}; --fig-ghost: ${l.panel};
}
body { background: ${l.bg}; }
/* "Go", the set you are in and the line under the title aren't finished things: they were lime only because lime was everything */
.st-lift .st-goflash, .st-count-in[data-go="true"] > b { color: ${l.work}; }
.st-track .st-marks .st-mark[data-at="now"] { border-color: ${l.work}; }
.st-lift #summary #sum-line, .st-lift #summary .st-end-line { color: ${l.text}; }
.st-hard-row i { background: ${l.muted} !important; opacity: 0.7; }
/* The stand-in for the finished mark: one stroke of the app's own brush, the same shape in every look, so only the color is judged */
.done-pic::before { display: none; }
.done-pic::after { left: 12%; right: auto; bottom: 5%; width: 46%; height: 9%; aspect-ratio: auto; background: ${l.finished}; -webkit-mask: var(--chalk) 0 0 / 100% 100% no-repeat; mask: var(--chalk) 0 0 / 100% 100% no-repeat; }
.st-lift #summary .done-word { display: inline; width: auto; height: auto; overflow: visible; font: inherit; color: inherit; background: none; -webkit-mask: none; mask: none; }
body.st-lift #summary[data-scene="true"][data-whole="true"]:not([hidden]) > #sum-title { font-size: 44px; letter-spacing: -0.03em; }
body.st-lift #summary[data-scene="true"][data-whole="true"]:not([hidden]) > #sum-title::after { display: block; height: 12px; max-width: 230px; background: ${l.finished}; }
`;

/** The look's room, over the one in use: colors only; the lamp on his skin stays as it is, so he is the same man in all of them. */
function room(l) {
  const n = (v) => (typeof v === 'string' ? Number(v) : v), deep = (o) => (Array.isArray(o) ? o.map(deep) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, deep(v)])) : n(o));
  const r = deep(l.room), hex = (c) => Number(`0x${c.slice(1)}`);
  return `
const NEW = ${JSON.stringify({ ...r, body: { ...r.body, work: hex(l.finished), red: hex(l.warn) } })}, OLD = LOOKS.studio;
LOOKS.palette = { ...OLD, back: NEW.back, floor: { ...OLD.floor, ...NEW.floor }, rims: NEW.rims, room: { ...OLD.room, warm: NEW.warm }, body: { ...OLD.body, ...NEW.body },
  gear: Object.fromEntries(Object.entries(OLD.gear).map(([k, [c, ...rest]]) => [k, [NEW.gear[k] ?? c, ...rest]])) };
export const LOOK = 'palette';
`;
}

/** The fourth panel: the name, what each color says, and the ride's colors beside them. */
export const key = (l) => `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap"><link rel="stylesheet" href="theme.css">
<style>
  body { margin: 0; box-sizing: border-box; width: 1920px; height: 1080px; padding: 84px 96px; font-family: Manrope; color: var(--text); display: grid; grid-template-rows: auto 1fr auto; }
  h1 { margin: 0; font: 700 148px/1 'Space Grotesk'; letter-spacing: -0.04em; color: var(--strong); } h1 + p { margin: 22px 0 0; font: 600 40px/1.3 Manrope; }
  .four { align-self: center; display: grid; grid-template-columns: repeat(4, 1fr); gap: 48px; } .four > div { display: grid; grid-template-rows: 150px auto; align-items: center; } .four b { font: 700 36px/1.2 Manrope; color: var(--strong); }
  .stroke { width: 300px; height: 34px; background: var(--ok); -webkit-mask: var(--chalk) 0 0 / 100% 100% no-repeat; mask: var(--chalk) 0 0 / 100% 100% no-repeat; }
  .go { justify-self: start; padding: 26px 66px; border-radius: 24px; background: var(--go); color: var(--on-go); font: 700 46px/1 'Space Grotesk'; }
  .lost { display: flex; align-items: center; gap: 18px; font: 700 40px/1 Manrope; color: var(--warn); }
  .ride { display: flex; align-items: end; gap: 60px; } .ride > b { font: 700 36px/1.4 Manrope; color: var(--strong); } .ride span { font: 700 76px/1 'Space Grotesk'; } .ride small { font: 600 30px Manrope; margin-left: 8px; }
  .zones { flex: 1; display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; align-items: end; } .zones i { height: 52px; border-radius: 10px; } .zones i:nth-child(4) { box-shadow: 0 0 0 5px var(--bg), 0 0 0 11px var(--ok); }
</style>
<header><h1>${l.name}</h1><p>${l.says}</p></header>
<div class="four">
  <div><div class="stroke"></div><b>Finished</b></div>
  <div><div class="go">Start</div><b>Press this</b></div>
  <div><svg viewBox="0 0 300 150" width="300" height="150" fill="none" stroke="var(--cue)" stroke-linecap="round"><path d="M30 130C90 128 190 96 236 34" stroke-width="11"/><path d="M14 112v36M216 22l42 20" stroke-width="8"/></svg><b>Working on it</b></div>
  <div><div class="lost"><svg viewBox="0 0 64 60" width="80" height="75"><path d="M32 3L62 57H2Z" fill="var(--warn)"/><path d="M32 22v17M32 47v1" stroke="var(--bg)" stroke-width="7" stroke-linecap="round"/></svg>Mic is off</div><b>Needs you</b></div>
</div>
<div class="ride"><b>On a ride<br><small style="margin:0;color:var(--muted)">numbers made up</small></b><span style="color:var(--power)">212<small>watts</small></span><span style="color:var(--hr)">148<small>bpm</small></span><div class="zones">${[1, 2, 3, 4, 5, 6, 7].map((z) => `<i style="background:var(--z${z})"></i>`).join('')}</div></div>`;

/** @param {{name: string, root: string, out: string, only?: string[]}} o */
async function draw({ name, root, out, only }) {
  const l = looks[name], copy = join(mkdtempSync(join(tmpdir(), 'palette-')), 'site'), to = join(out, name);
  if (!l) throw new Error(`no look ${name}: ${Object.keys(looks).join(', ')}`);
  mkdirSync(to, { recursive: true });
  cpSync(root, copy, { recursive: true, filter: (p) => !/\/(\.git|node_modules)(\/|$)/.test(p) });
  writeFileSync(join(copy, 'palette-look.css'), tokens(l));
  const swap = (file, from, into) => { const p = join(copy, file), was = readFileSync(p, 'utf8'), now = was.replace(from, into); if (was === now) throw new Error(`${file}: nothing to swap`); writeFileSync(p, now); };
  swap('strength.html', '</head>', '<link rel="stylesheet" href="palette-look.css">\n</head>');
  swap('src/lifter3d/looks.js', /export const LOOK = .*;/, room(l));
  swap('src/lifter3d/marks.js', /export const LIGHT = '#\w+'/, `export const LIGHT = '${l.work}'`);
  swap('src/lifter3d/marks.js', /good: '#\w+', bad: '#\w+'/, `good: '${l.finished}', bad: '${l.warn}'`);
  writeFileSync(join(copy, 'palette-key.html'), key(l).replace('href="theme.css">', 'href="theme.css"><link rel="stylesheet" href="palette-look.css">'));
  const shots = mkdtempSync(join(tmpdir(), 'stills-'));
  if (!only?.length || only.includes('recap-')) {
    execFileSync(process.execPath, ['tools/lifter3d/stills.mjs', LIFTS.join(','), '--out', shots], { cwd: copy, stdio: 'inherit' });
    for (const f of readdirSync(shots)) copyFileSync(join(shots, f), join(copy, 'src/lifter3d/stills', f.replace('.png', '.webp'))); // a browser goes by what is in the file
  }
  const { states, WALKS } = await import(pathToFileURL(join(copy, 'tools/critic/states.mjs')).href);
  const walks = WALKS.filter((w) => Object.keys(SCREENS).some((s) => w.name.startsWith(s) && (!only?.length || only.includes(s)))).map((w) => ({ ...w, path: `${w.path ?? 'strength.html'}${(w.path ?? '').includes('?') ? '&' : '?'}lifter=3d-any` }));
  const made = await states({ root: copy, out: shots, sizes: ['tv'], walks });
  const wanted = Object.values(SCREENS).flat(), got = readdirSync(join(shots, 'tv')).filter((f) => !/\.long\./.test(f));
  for (const f of got) if (wanted.some((w) => (w instanceof RegExp ? w.test(f.replace('.png', '')) : `${w}.png` === f))) copyFileSync(join(shots, 'tv', f), join(to, f));
  const { shots: page } = await import('../look/shots.mjs');
  await page({ out: to, at: ['palette-key.html'], sizes: ['1920x1080'], root: copy });
  rmSync(shots, { recursive: true, force: true });
  return { name, made, got };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2), opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  const names = opt('--look', Object.keys(looks).join(',')).split(',');
  for (const name of names) console.log(JSON.stringify(await draw({ name, root: resolve(opt('--root', HERE)), out: resolve(opt('--out', 'out')), only: opt('--only')?.split(',') }), null, 1));
}
