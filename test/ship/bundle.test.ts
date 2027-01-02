/** The bundle a release is made of (tools/bundle, docs/adr/0131): every page has one, nothing is in it twice, nothing it finds by name or place at run time is lost, and it tells nobody anything. */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bundle } from '../../tools/bundle/bundle.mts';
import { where } from '../../tools/bundle/where.mts';
import { dead, old, shapes, waits } from '../../tools/bundle/dead.mts';
import { build } from '../../tools/weight/check.mts';
import { emit, onDisk, served } from '../../tools/ts/js.mts';

const root = new URL('../../', import.meta.url).pathname, dirs = [], dir = () => (dirs.push(mkdtempSync(join(tmpdir(), 'bundle-'))), dirs.at(-1)); after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));
const site = build(dir()), scripts = readdirSync(join(site, 'b')).filter((f) => f.endsWith('.js')), text = (f) => readFileSync(join(site, f), 'utf8'), code = scripts.map((f) => text(`b/${f}`)).join('\n');
const made = dir(); for (const f of [...readdirSync(root).filter((x) => /\.(html|css)$/.test(x) || x === 'pulse.ts'), 'src']) cpSync(join(root, f), join(made, f), { recursive: true, filter: (x) => !/\.(mp4|webp|jpg|bin)$/.test(x) });
emit(made);
cpSync(join(made, 'index.html'), join(made, 'apps.html')); const again = dir(); cpSync(made, again, { recursive: true }); await bundle(again, 'another'); // the same code in another folder, for another version
const { outputs, unused, spare, entries, stats } = await bundle(made, 'abc1234', { maps: true });

test('every page asks for bundled files only, by names that say what is in them, with its version on its styles', () => {
  for (const p of readdirSync(site).filter((f) => f.endsWith('.html'))) {
    const refs = [...text(p).matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^":]+\.(?:js|css)[^"]*)"/g)].map((m) => m[1]).filter((f) => f !== 'pulse.js'); assert.ok(refs.length, p);
    for (const r of refs) { assert.match(r, /^b\/[\w-]+-([0-9a-f]{10}\.[jt]s|[0-9a-f]{10}\.css\?v=abc1234)$/, p); assert.ok(existsSync(join(site, r.split('?')[0])), r); }
  }
  const js = (n) => entries[`ride~src/${n}.js`]; assert.ok(js('mock')); const ride = text('ride.html'), at = (n) => ride.indexOf(`<script type="module" src="${js(n)}"`); assert.ok(at('mock') > 0 && at('mock') < at('diag') && at('diag') < at('app'), 'mock mode and the diagnostics stand before the app');
});
test('no piece of code runs twice on a page: two copies would each keep a state of their own', () => {
  for (const p of readdirSync(site).filter((f) => f.endsWith('.html') && text(f).includes('src="b/'))) assert.equal(new Set(text(p).match(/b\/run-[0-9a-f]+\.[jt]s/g)).size, 1, `${p}: one runtime, which starts each piece once`);
});
test('what is found at run time is still found: scripts by name, the worker, and every picture, film and shape beside a script', () => {
  const src = (readdirSync(join(root, 'src'), { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && !f.includes('vendor')), all = src.map((f) => readFileSync(join(root, 'src', f), 'utf8')).join('\n');
  for (const m of all.matchAll(/\bimport\(`([^`]*)`\)/g)) assert.match(m[1], /^(\.\/|\$\{at\})/, `the bundler can't see what ${m[1]} is`);
  assert.deepEqual([...code.matchAll(/\bimport\((?!"\.\/[\w-]+\.[jt]s"\))[^)]{0,40}/g)].map((m) => m[0]).filter((x) => !/ort\.wasm|import\(\w+\("ort|^import\(`\.\/`\+\w+\.u\(\w+$/.test(x)), [], 'asked for by a name that nobody rewrote');
  const ear = readFileSync(join(site, 'hear-worker.js'), 'utf8'); assert.match(ear, /from ["']\.\/hear-parts\.js["']/, 'the phone test’s worker stands outside the bundle, and what it needs stands beside it'); assert.ok(existsSync(join(site, 'hear-parts.js'))); assert.match(ear, /await import\(url\(["']ort\.wasm\.min\.mjs["']\)\)/);
  for (const f of ['goblet-squat', 'index', 'family-presses', 'ask/rfe-1half']) assert.ok(code.includes(`"./${f}.js":[`), f);
  const paint = stats.chunks.filter((c) => c.modules.some((m) => m.nameForCondition?.endsWith('/lifter3d/painter.js'))); assert.equal(paint.length, 1); assert.ok(scripts.includes(paint[0].files[0]));
  assert.match(code, /new Worker\(new URL\((\w+)\.p\+\1\.u\(\d+\),\1\.b\)/); assert.ok(code.includes(`${paint[0].files[0].slice(2, 12)}`), 'and the page knows its name');
  for (const s of scripts) for (const m of text(`b/${s}`).matchAll(/\b(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) assert.ok(existsSync(join(site, 'b', m[1])) && m[1] !== './', `${s} names ${m[1]}: src/swap.js, also the one already on his phone, asks for every name it can read, and offers no update when one isn't there`);
  const places = [...code.matchAll(/new URL\("(\.\.\/[^"]+)",import\.meta\.url\)/g)].map((m) => m[1]); assert.ok(places.length > 8, `${places.length}`);
  for (const p of places) assert.ok(onDisk(join(root, 'b', '..', p.slice(3))), p);
});
test('it tells nobody anything: no notes, no map, no folder of the machine it was made on; the same code always gets the same names', async () => {
  assert.doesNotMatch(code, /sourceMappingURL|\/tmp\/|\/home\/|\/runner\//); assert.equal(readdirSync(join(site, 'b')).some((f) => f.endsWith('.map')), false);
  assert.deepEqual(readdirSync(join(again, 'b')).filter((f) => f.endsWith('.js')).sort(), [...scripts].sort());
});
test('a place in a bundled script leads back to our own line', () => {
  const f = Object.keys(outputs).find((x) => outputs[x].inputs.includes('src/worker-here.js') && readFileSync(join(made, x), 'utf8').includes('"sw.js"')), js = readFileSync(join(made, f), 'utf8'), i = js.indexOf('"sw.js"'), line = js.slice(0, i).split('\n').length, col = i - js.lastIndexOf('\n', i);
  const n = readFileSync(join(root, 'src/worker-here.ts'), 'utf8').split('\n').findIndex((l) => l.includes("register('sw.js')")) + 1; assert.equal(where(made, `https://x.test/${f}:${line}:${col}`), `src/worker-here.js:${n}`);
});
test('every picture a style names is still there: the small marks drawn in the sheet itself, and the files beside it', () => {
  // Dec 31: a mark in quotes, url("data:…"), came out as url(../"data:…"), which no browser reads: every mark on the live site was a plain square
  const drawn = (css) => (css.match(/url\((["']?)data:/g) ?? []).length, sheets = readdirSync(join(site, 'b')).filter((f) => f.endsWith('.css')); assert.ok(sheets.length > 3, `${sheets.length}`);
  for (const f of sheets) {
    const css = text(`b/${f}`); assert.doesNotMatch(css, /url\([^"')]+["']/, `${f}: a quote inside an address`); assert.doesNotMatch(css, /url\(\.\.\/%23/, `${f}: a drawing that names a part of itself`);
    for (const m of css.matchAll(/url\((["']?)((?!data:|https?:|#|%23)[^"')]+)\1\)/g)) assert.ok(existsSync(join(site, 'b', m[2].split(/[?#]/)[0])), `${f} names ${m[2]}`);
  }
  const p = text('strength.html'), asked = [...readFileSync(join(root, 'strength.html'), 'utf8').matchAll(/<link rel="stylesheet" href="([^":?]+\.css)/g)].map((m) => readFileSync(join(root, m[1]), 'utf8').replace(/\/\*[^]*?\*\//g, '')).join('\n');
  assert.ok(drawn(asked) > 10); assert.equal(drawn(text(p.match(/href="(b\/[\w-]+\.css)/)[1])), drawn(asked), 'as many marks as the page has at home');
});
test('what no page reaches stays home', () => { assert.equal(readdirSync(join(site, 'src'), { recursive: true }).some((f) => f.endsWith('.js')), false); });

const ours = (readdirSync(join(root, 'src'), { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && !f.includes('vendor')).map((f) => `src/${f.replace(/ts$/, 'js')}`), read = (f) => `${served(onDisk(join(root, f)))}`;
test('nothing new that nobody uses: no script that no page reaches, no export for nobody, no barrel, no list that keeps everything', () => { // docs/adr/0142
  const was = old(), fresh = dead({ unused, spare }, read, ours).filter((x) => !was.includes(x));
  assert.deepEqual(fresh, [], 'take it out, or put it in with the screen that uses it. For a test or a tool alone? Then it lives there. A barrel: import from the file that has it. A list whose every entry the app can ask for says so (tools/bundle/dead.mjs)');
});
test('planted, each is caught: a script, an export and a gauge nobody uses, a barrel in both its forms, a glued list', async () => {
  const plant = dir(), put = (f, js) => writeFileSync(join(plant, f), js); mkdirSync(join(plant, 'src'));
  put('index.html', '<head></head><script type="module" src="src/app.js"></script>');
  put('src/app.js', "import { used } from './parts.js';\nimport { near } from './door.js';\nconst lazy = () => import('./later.js');\ndocument.title = used() + near; lazy();");
  put('src/parts.js', "/** other() is spoken of here, which is no use of it */\nexport const used = () => tested();\nexport const other = () => 'nobody';\nexport const tested = () => 'by a test, and used above';\nexport const GAUGE = /* #__PURE__ */ Object.freeze({ id: 'gauge.new' });");
  put('src/door.js', "import { near } from './near.js';\nexport { near };\nexport { far } from './near.js';"); put('src/near.js', "export const near = 'n', far = 'f';\nimport { used, other } from './parts.js';\nexport const ALL = { used, other };\nconsole.log(ALL);");
  put('src/later.js', "export default 'asked for while it runs';"); put('src/alone.js', 'export const forgotten = 1;'); put('src/words.js', '/** Types alone: nothing of it runs. */\nexport {};\n');
  const files = readdirSync(join(plant, 'src')).map((f) => `src/${f}`), text = Object.fromEntries(files.map((f) => [f, readFileSync(join(plant, f), 'utf8')]));
  assert.deepEqual(dead(await bundle(plant, 'planted'), (f) => text[f], files), ['src/alone.js: file', 'src/door.js: barrel far', 'src/door.js: barrel near', 'src/near.js: catalog ALL', 'src/near.js: export far', 'src/parts.js: export GAUGE']); // other(): the glued list keeps it, so the bundler can't say
});
test('a list that says why it holds everything passes; so does one of its own things, or one that uses what it names', () => {
  const two = "import { a } from './a.js';\nimport { b } from './b.js';\n";
  assert.deepEqual(shapes(`${two}export const ALL = { ...a, ...b };`), ['catalog ALL']); assert.deepEqual(shapes("import * as ALL from './all.js';\nconst BY = Object.fromEntries(Object.values(ALL).map((m) => [m.id, m]));"), ['catalog BY']);
  assert.deepEqual(shapes(`${two}/** any of them can be asked for: by the lift he is on */\nexport const ALL = { ...a, ...b };`), []);
  assert.deepEqual(shapes(`${two}const x = { left: a(1), right: b.width };\nexport { x };`), []);
});
test('a script that waits for its screen passes until its day and not after', () => {
  const js = '/**\n * Waits for its screen: the finish page, by 2027-01-31.\n */';
  assert.deepEqual([waits(js, '2027-01-31'), waits(js, '2027-02-01'), waits('/** Waits for its screen: some day */', '2027-01-01'), waits('', '2027-01-01')], [true, false, false, false]);
});
