/** The bundle a release is made of (tools/bundle, docs/adr/0124): every page has one, nothing is in it twice, nothing it finds by name or place at run time is lost, and it tells nobody anything. */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bundle } from '../../tools/bundle/bundle.mjs';
import { where } from '../../tools/bundle/where.mjs';
import { build } from '../../tools/weight/check.mjs';

const root = new URL('../../', import.meta.url).pathname, dirs = [], dir = () => (dirs.push(mkdtempSync(join(tmpdir(), 'bundle-'))), dirs.at(-1)); after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));
const site = build(dir()), scripts = readdirSync(join(site, 'b')).filter((f) => f.endsWith('.js')), text = (f) => readFileSync(join(site, f), 'utf8'), code = scripts.map((f) => text(`b/${f}`)).join('\n');
const made = dir(); for (const f of [...readdirSync(root).filter((x) => /\.(html|css)$/.test(x) || x === 'pulse.js'), 'src']) cpSync(join(root, f), join(made, f), { recursive: true, filter: (x) => !/\.(mp4|webp|jpg|bin)$/.test(x) });
const again = dir(); cpSync(made, again, { recursive: true }); await bundle(again, 'another'); // the same code in another folder, for another version
const { outputs, unused, workers } = await bundle(made, 'abc1234', { maps: true });

test('every page asks for bundled files only, by names that say what is in them, with its version on its styles', () => {
  for (const p of readdirSync(site).filter((f) => f.endsWith('.html'))) {
    const refs = [...text(p).matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^":]+\.(?:js|css)[^"]*)"/g)].map((m) => m[1]).filter((f) => f !== 'pulse.js'); assert.ok(refs.length, p);
    for (const r of refs) { assert.match(r, /^b\/[\w-]+-([A-Z0-9]{8}\.js|[0-9a-f]{10}\.css\?v=abc1234)$/, p); assert.ok(existsSync(join(site, r.split('?')[0])), r); }
  }
  const ride = text('ride.html'), at = (n) => ride.indexOf(`<script type="module" src="b/${n}-`); assert.ok(at('mock') > 0 && at('mock') < at('diag') && at('diag') < at('app'), 'mock mode and the diagnostics stand before the app');
});
test('no piece of code is in two files: two copies would each keep a state of their own', () => {
  const homes = {}; for (const [f, o] of Object.entries(outputs)) for (const i of Object.keys(o.inputs ?? {})) if (o.inputs[i].bytesInOutput) (homes[i] ??= []).push(f);
  assert.deepEqual(Object.entries(homes).filter(([, l]) => l.length > 1), []); assert.deepEqual(Object.keys(workers), ['src/lifter3d/painter.js']);
});
test('what is found at run time is still found: scripts by name, the worker, and every picture, film and shape beside a script', () => {
  const src = readdirSync(join(root, 'src'), { recursive: true }).filter((f) => f.endsWith('.js') && !f.includes('vendor')), all = src.map((f) => readFileSync(join(root, 'src', f), 'utf8')).join('\n');
  for (const m of all.matchAll(/\bimport\(`([^`]*)`\)/g)) assert.match(m[1], /^(\.\/|\$\{at\})/, `the bundler can't see what ${m[1]} is`);
  assert.deepEqual([...code.matchAll(/\bimport\((?!"\.\/[\w-]+\.js"\))[^)]{0,40}/g)].map((m) => m[0]).filter((x) => !/ort\.wasm|import\(\w+\("ort/.test(x)), [], 'asked for by a name that nobody rewrote');
  for (const f of ['goblet-squat', 'index', 'family-presses']) assert.ok(code.includes(`lifts/${f}.js":()=>import("./`), f); assert.match(code, /technique-sheets\/ask\/[\w-]+\.js":\(\)=>import\("\.\//);
  const [w] = Object.values(workers); assert.ok(scripts.includes(w.slice(2)) || scripts.some((s) => s.startsWith('painter-'))); assert.match(code, /new Worker\(new URL\("\.\/painter-[A-Z0-9]{8}\.js",import\.meta\.url\),\{type:"module"\}\)/);
  const places = [...code.matchAll(/new URL\("(\.\.\/[^"]+)",import\.meta\.url\)/g)].map((m) => m[1]); assert.ok(places.length > 8, `${places.length}`);
  for (const p of places) assert.ok(existsSync(join(root, 'b', '..', p.slice(3))), p);
});
test('it tells nobody anything: no notes, no map, no folder of the machine it was made on; the same code always gets the same names', async () => {
  assert.doesNotMatch(code, /sourceMappingURL|\/tmp\/|\/home\/|\/runner\//); assert.equal(readdirSync(join(site, 'b')).some((f) => f.endsWith('.map')), false);
  assert.deepEqual(readdirSync(join(again, 'b')).filter((f) => f.endsWith('.js')).sort(), [...scripts].sort());
});
test('a place in a bundled script leads back to our own line', () => {
  const f = Object.keys(outputs).find((x) => outputs[x].entryPoint === 'src/app.js'), js = readFileSync(join(made, f), 'utf8'), i = js.indexOf('"sw.js"'), line = js.slice(0, i).split('\n').length, col = i - js.lastIndexOf('\n', i);
  const n = readFileSync(join(root, 'src/app.js'), 'utf8').split('\n').findIndex((l) => l.includes("register('sw.js')")) + 1; assert.equal(where(made, `https://x.test/${f}:${line}:${col}`), `src/app.js:${n}`);
});
test('what no page reaches stays home', () => { assert.equal(readdirSync(join(site, 'src'), { recursive: true }).some((f) => f.endsWith('.js')), false); assert.ok(unused.length < 20, unused.join(' ')); });
