#!/usr/bin/env node
/** One version of the trial's screen, put together: src/index.html, src/main.* and src/style.css into dist/, with the packages its cell.json names, fetched into a folder outside the repo. */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const STORE = join(tmpdir(), 'access-trial-packages');
export const PACKAGES = ['esbuild@0.28.2', 'react@19.3.1', 'react-dom@19.3.1', 'react-aria-components@1.23.0', '@awesome.me/webawesome@3.16.0'];
export function packages() {
  if (existsSync(join(STORE, 'node_modules/esbuild'))) return STORE;
  mkdirSync(STORE, { recursive: true });
  const r = spawnSync('npm', ['install', '--prefix', STORE, '--no-audit', '--no-fund', '--ignore-scripts', ...PACKAGES], { encoding: 'utf8', timeout: 240000 });
  if (r.status) throw new Error(r.stderr.slice(-600));
  return STORE;
}
/** @param {string} cell its folder @param {string} [to] @returns {Promise<{ok: boolean, words: string}>} */
export async function build(cell, to = join(cell, 'dist')) {
  const store = packages(), src = join(cell, 'src');
  const esbuild = await import(pathToFileURL(join(store, 'node_modules/esbuild/lib/main.js')));
  const main = ['main.jsx', 'main.tsx', 'main.js'].map((f) => join(src, f)).find(existsSync);
  if (!main || !existsSync(join(src, 'index.html'))) return { ok: false, words: 'src/index.html and src/main.js (or main.jsx) have to be there' };
  rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
  try {
    const r = await esbuild.build({ entryPoints: [{ in: main, out: 'main' }], bundle: true, minify: true, format: 'esm', target: 'es2022', jsx: 'automatic', outdir: to, nodePaths: [join(store, 'node_modules')], define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.svg': 'dataurl', '.woff2': 'dataurl' }, legalComments: 'none', logLevel: 'silent' });
    if (existsSync(join(src, 'style.css'))) await esbuild.build({ entryPoints: [join(src, 'style.css')], bundle: true, minify: true, outdir: to, nodePaths: [join(store, 'node_modules')], logLevel: 'silent' });
    cpSync(join(src, 'index.html'), join(to, 'index.html'));
    const css = existsSync(join(to, 'main.css')) ? ' main.css' : '';
    return { ok: true, words: `built: main.js ${(statSync(join(to, 'main.js')).size / 1024).toFixed(0)} KB${css ? `; your script brought styles of its own, link main.css too` : ''}${r.warnings.length ? `\n${r.warnings.map((w) => w.text).join('\n')}` : ''}` };
  } catch (e) { return { ok: false, words: (e.errors ?? [{ text: e.message }]).slice(0, 8).map((x) => `${x.location ? `${x.location.file.split('/src/').pop()}:${x.location.line}: ` : ''}${x.text}`).join('\n') }; }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) { const r = await build(resolve(process.argv[2])); console.log(r.words); process.exit(r.ok ? 0 : 1); }
