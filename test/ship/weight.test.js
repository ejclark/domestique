/**
 * Nothing goes out bigger than it has to be (docs/adr/0123). On Dec 29 a new 3D man went live at twice the size he needed, past
 * a size limit that somebody had just raised. Here the site is built as a release builds it, and every file in it is packed again to see if it gets smaller.
 * Below that: kinds of waste put in on purpose. Each has to be seen, or this check is worth nothing.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { deflateSync, gunzipSync, gzipSync, inflateSync } from 'node:zlib';
import { build, check, limits } from '../../tools/weight/check.mjs';
import { look } from '../../tools/weight/rules.mjs';
import { slimCss, slimHtml, slimJs } from '../../tools/weight/slim.mjs';
import { neighbors } from '../../tools/weight/neighbors.mjs';
import { unfold } from '../../src/lifter3d/film-man-file.js';

const at = (f) => new URL(`../../${f}`, import.meta.url), file = (f) => readFileSync(at(f));
/** A site of these files. */
async function site(files) {
  const dir = mkdtempSync(join(tmpdir(), 'plant-'));
  try { for (const [f, b] of Object.entries(files)) { mkdirSync(join(dir, dirname(f)), { recursive: true }); writeFileSync(join(dir, f), b); } return await check(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('what a release sends can not be packed better, and no size limit was raised past that question', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'weight-'));
  try { const { rows, wrong } = await check(build(dir)); assert.ok(rows.length > 1000, `${rows.length} files`); assert.deepEqual([...wrong, ...await limits(rows)], []); } finally { rmSync(dir, { recursive: true, force: true }); }
});

/** The film man as he went out on Dec 29: every column whole, triangles and points in any order. */
async function asHeWas() {
  const dir = 'src/lifter3d/man/phone/', { head, parts } = await unfold(JSON.parse(file(`${dir}shape.json`)), new Uint8Array(gunzipSync(file(`${dir}shape.bin`))));
  const meta = { head, parts: {} }, out = []; let long = 0, dice = 7; const roll = (n) => (dice = (dice * 48271) % 2147483647) % n, mix = (n) => { const l = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i; i--) { const k = roll(i + 1); [l[i], l[k]] = [l[k], l[i]]; } return l; };
  const add = (list, wide) => { const n = list.length / wide, two = list.BYTES_PER_ELEMENT > 1, lo = Buffer.alloc(list.length), hi = Buffer.alloc(two ? list.length : 0); let k = 0;
    for (let c = 0; c < wide; c++) for (let i = 0, was = 0; i < n; i++, k++) { const v = list[i * wide + c]; let d = v - was; was = v; if (two) { d = (d << 16) >> 16; d = (d << 1) ^ (d >> 31); hi[k] = d >> 8; } lo[k] = d; }
    const col = [long, n, wide, two ? 2 : 1]; out.push(lo, hi); long += lo.length + hi.length; return col; };
  for (const name of ['skin', 'shorts']) { // hundreds of short runs, as a modeling program leaves them
    const p = parts[name], n = p.P.length / 3, RUN = 40, runs = mix(Math.ceil(n / RUN)).flatMap((r) => Array.from({ length: RUN }, (_, i) => r * RUN + i)).filter((v) => v < n), place = new Int32Array(n); runs.forEach((v, i) => { place[v] = i; });
    const move = (list, w) => { const o = new list.constructor(list.length); runs.forEach((v, i) => { for (let k = 0; k < w; k++) o[i * w + k] = list[v * w + k]; }); return o; }, T = p.I.length / 3, tris = mix(Math.ceil(T / RUN)).flatMap((r) => Array.from({ length: RUN }, (_, i) => r * RUN + i)).filter((t) => t < T);
    meta.parts[name] = { I: add(Uint16Array.from(tris.flatMap((t) => [0, 1, 2].map((k) => place[p.I[t * 3 + k]]))), 1), ...Object.fromEntries(Object.entries({ P: 3, N: 4, Q: 4, W: 4 }).filter(([k]) => p[k]).map(([k, w]) => [k, add(move(p[k], w), w)])) };
  }
  return { 'src/lifter3d/man/phone/man.json': JSON.stringify(meta), 'src/lifter3d/man/phone/man.bin': gzipSync(Buffer.concat(out), { level: 9 }) };
}
test('the fault this was built for: a shape with its triangles in any order is stopped, and the file and the way to pack it are named', async () => {
  const { wrong, rows } = await site(await asHeWas()), r = rows.find((x) => x.file.endsWith('man.bin'));
  assert.ok(r.left > r.now * 0.2, `${r.left} of ${r.now}`); assert.match(wrong[0], /^src\/lifter3d\/man\/phone\/man\.bin: \d+ of \d+ KB could go with nothing lost\. node tools\/lifter3d\/film-man\/squeeze\.mjs/);
});
test('the drawn body is written neighbor after neighbor; the same body in any other order is stopped', async () => {
  const near = () => file('src/lifter3d/body/body.json'), name = 'src/lifter3d/body/body.bin', good = await look(name, file(name), near); assert.ok(good.left < 12000, `${good.left}`);
  const I = Uint16Array.of(0, 1, 2, 5, 4, 3, 2, 1, 3), { index, order } = neighbors(I, 6, [9]); // the third triangle touches the first, the second touches that
  assert.deepEqual([...index].map((v) => order[v]), [0, 1, 2, 2, 1, 3, 5, 4, 3]); assert.equal(new Set(order).size, 6);
});

test('other waste, put in on purpose, is stopped: notes, sound nobody hears, empty room, weak packing, hidden notes in pictures, the same file twice', async () => {
  const clip = file('src/lifter3d/how/band-row.mp4'), silent = Buffer.from(clip); for (let i = silent.indexOf('vide'); i >= 0; i = silent.indexOf('vide', i + 1)) silent.write('soun', i, 'latin1');
  const room = Buffer.alloc(40000); room.writeUInt32BE(40000, 0); room.write('free', 4, 'latin1');
  const icon = file('icons/icon-512.png'), idat = icon.indexOf('IDAT'), n = icon.readUInt32BE(idat - 4), loose = deflateSync(inflateSync(icon.subarray(idat + 4, idat + 4 + n)), { level: 1 }), len = Buffer.alloc(4); len.writeUInt32BE(loose.length);
  const pic = file('src/lifter3d/man/pores.webp'), exif = Buffer.concat([Buffer.from('EXIF'), Buffer.from([0, 80, 0, 0]), Buffer.alloc(20480, 'where it was taken')]), tagged = Buffer.concat([pic, exif]); tagged.writeUInt32LE(tagged.length - 8, 4);
  const photo = file('src/dinner/photos/pizza.jpg'), com = Buffer.alloc(12000, 'x'); com.set([0xff, 0xfe, (com.length - 2) >> 8, (com.length - 2) & 255]);
  const plants = {
    'a.js': `export const a = 1;\n${Array.from({ length: 900 }, (_, i) => `// why ${i * 7919} was picked and not ${i * 104729}\n`).join('')}`,
    'b.mp4': silent, 'c.mp4': Buffer.concat([clip, room]), 'd.png': Buffer.concat([icon.subarray(0, idat - 4), len, Buffer.from('IDAT'), loose, Buffer.alloc(4), icon.subarray(idat + 8 + n)]),
    'e.webp': tagged, 'f.jpg': Buffer.concat([photo.subarray(0, 2), com, photo.subarray(2)]), 'g.jpg': photo, 'h.jpg': photo,
  };
  const { wrong } = await site(plants), says = (f) => wrong.some((w) => w.startsWith(`${f}:`));
  assert.deepEqual(Object.keys(plants).filter((f) => !says(f)), ['g.jpg'], wrong.join('\n')); // the first of two is the one to keep
});
test('a kind of file that nobody has a rule for is stopped, and so are numbers that nobody can open', async () => {
  let dice = 7; const noise = Buffer.from(Array.from({ length: 60000 }, () => (dice = (dice * 48271) % 2147483647) >> 8 & 255));
  const { wrong } = await site({ 'man.glb': Buffer.alloc(100), 'src/new.bin': noise, 'src/zipped.bin': gzipSync(noise), 'small.bin': Buffer.alloc(300) });
  assert.equal(wrong.length, 3, wrong.join('\n')); assert.match(wrong[0], /^man\.glb: nothing here knows \.glb files: add a rule/);
  for (const w of wrong.slice(1)) assert.match(w, /^src\/(new|zipped)\.bin: no rule can open it, so nobody knows if 59 KB is much/);
});
test('a script asked for by two addresses is stopped', async () => {
  const { wrong } = await site({ 'p.html': '<script type="module" src="src/a.js?v=1"></script><script type="module" src="src/b.js"></script>', 'src/a.js': 'export const a=1', 'src/b.js': "import{a}from'./a.js';a" });
  assert.match(wrong.join('\n'), /^src\/a\.js: a page asks for it by two addresses/);
});
test('a size limit goes up only with the answer beside it, and the answer has to stay true', async () => {
  const held = (kb) => ({ him: { about: /him/, now: async () => kb, where: 'HIM.kb' } }), rows = [{ file: 'him.bin', now: 2e6, left: 5000 }], kept = { him: { kb: 800, couldGo: 5 } };
  assert.match((await limits(rows, { held: held(2700), kept }))[0], /^HIM\.kb went from 800 to 2700 KB\. First: is what it carries packed well\?/);
  assert.deepEqual(await limits(rows, { held: held(800), kept }), []);
  assert.match((await limits([{ file: 'him.bin', now: 2e6, left: 330000 }], { held: held(800), kept }))[0], /322 KB of its files could go now, it was 5/);
});

test('slimming takes out our notes and nothing else: every token, every line, every address of a script', () => {
  const js = "/** why */\nimport { a } from '../a.js'; // where\nconst s = '// no', t = `/* ${a /* b */} */ // c`, r = /\\/\\*/g; const q = a /* x */ / 2;\nreturnless: {\n  /* two\n     lines */ q\n}\nexport { s, t, r };\n";
  const out = slimJs(js, { address: (s) => `${s}?v=1` });
  assert.equal(out, " \nimport { a } from '../a.js?v=1';  \nconst s = '// no', t = `/* ${a  } */ // c`, r = /\\/\\*/g; const q = a   / 2;\nreturnless: {\n  \n q\n}\nexport { s, t, r };\n");
  assert.equal(out.split('\n').length, js.split('\n').length); // an error on his phone names the line in our own file
  assert.throws(() => slimJs('const = 1'));
  assert.equal(slimCss('a{b:url(x/*y*/z)} /* n */\n\n.c::after{content:"/* s */"}'), 'a{b:url(x/*y*/z)} \n.c::after{content:"/* s */"}');
  assert.equal(slimHtml('<!-- n --><pre><!-- k --></pre><script>// n\nvar a = "<!-- s -->";</script>'), '<pre><!-- k --></pre><script> \nvar a = "<!-- s -->";</script>');
});
