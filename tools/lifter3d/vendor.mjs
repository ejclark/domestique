#!/usr/bin/env node
/**
 * Packs the parts of three.js the lifter needs into one local file, so the app fetches nothing from outside.
 *   node tools/lifter3d/vendor.mjs <folder whose node_modules holds three and esbuild>
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const from = resolve(process.argv[2]);
const need = createRequire(join(from, 'x.js'));
const root = fileURLToPath(new URL('../../src/lifter3d/', import.meta.url));
const three = join(from, 'node_modules/three');
const { version } = JSON.parse(readFileSync(join(three, 'package.json'), 'utf8'));
mkdirSync(join(root, 'vendor'), { recursive: true });
const out = await need('esbuild').build({
  entryPoints: [fileURLToPath(new URL('three-parts.js', import.meta.url))], bundle: true, minify: true, format: 'esm', write: false, legalComments: 'none',
  alias: { three: join(three, 'build/three.module.js') },
  banner: { js: `/* three.js ${version}, MIT, only the parts named in tools/lifter3d/three-parts.js. License: three.LICENSE. Made by tools/lifter3d/vendor.mjs */` },
});
const text = out.outputFiles[0].text;
writeFileSync(join(root, 'vendor/three.js'), text);
writeFileSync(join(root, 'vendor/three.LICENSE'), readFileSync(join(three, 'LICENSE')));
console.log(JSON.stringify({ version, kb: Math.round(text.length / 1024), gzipKb: Math.round(gzipSync(text).length / 1024) }));
