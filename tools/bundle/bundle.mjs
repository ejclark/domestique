#!/usr/bin/env node
/**
 * Bundles the built site: every script and style a page needs in a few files, named by what is in them. Only a release does this (build-site.sh); here and on
 * the laptop the source runs as it is.
 *   node tools/bundle/bundle.mjs <built site> <version> [--say]     --say: every file, its size, and code that no page reaches
 * pages.json, for sw.js: every script that each page can ever ask for, so that it can have them all before the site moves on.
 * What a page names in its html is an entry. Code that two entries share, and code that is asked for later, gets a file of its own (chunk).
 * Pictures, films and shapes keep their names; a script that finds them beside itself (import.meta.url) goes on finding them from its new place.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { esbuild as pinned } from './esbuild.mjs';
import { filesIn } from '../weight/slim.mjs';

export const DIR = 'b';
const SCRIPT = /<script type="module" src="([^":?]+\.js)(?:\?[^"]*)?"><\/script>/g, SHEET = /<link rel="stylesheet" href="([^":?]+\.css)(?:\?[^"]*)?"\s*\/?>/g;
const short = (text) => createHash('sha256').update(text).digest('hex').slice(0, 10);

/** @param {string} site @param {string} version @param {{ maps?: boolean }} [o] maps: beside each script, where each piece of it came from; never published (where.mjs) */
export async function bundle(site, version, { maps = false } = {}) {
  const esbuild = await pinned();
  site = resolve(site); mkdirSync(join(site, DIR), { recursive: true });
  const pages = readdirSync(site).filter((f) => f.endsWith('.html')), html = Object.fromEntries(pages.map((p) => [p, readFileSync(join(site, p), 'utf8')])), entries = new Set(), workers = {};
  for (const p of pages) for (const [, src] of html[p].matchAll(SCRIPT)) entries.add(src);
  const common = { absWorkingDir: site, bundle: true, minify: true, format: 'esm', target: 'chrome111', charset: 'utf8', legalComments: 'none', metafile: true, write: true, logLevel: 'error', outdir: join(site, DIR), entryNames: '[name]-[hash]', chunkNames: 'c-[hash]', ...(maps && { sourcemap: 'external' }) };
  const worker = async (file) => (workers[file] ??= Object.keys((await esbuild.build({ ...common, entryPoints: [file], plugins: [places] })).metafile.outputs)[0]);
  /** Three things a bundler can't know by itself. */
  const places = { name: 'places', setup(b) {
    b.onLoad({ filter: /\.js$/ }, async ({ path }) => {
      let js = readFileSync(path, 'utf8'); if (!/import\.meta\.url|import\(`\$\{/.test(js)) return null;
      for (const [all, spec] of js.matchAll(/new Worker\(new URL\('(\.[^']+)', import\.meta\.url\)/g)) js = js.replace(all, `new Worker(new URL(${JSON.stringify(`./${basename(await worker(relative(site, join(dirname(path), spec))))}`)}, import.meta.here)`); // a worker is a program of its own
      js = js.replace(/import\(`\$\{(\w+)\}/g, (all, name) => { const at = new RegExp(`\\b${name} = '([^']*)'`).exec(js)?.[1]; return at === undefined ? all : `import(\`${at}`; }); // so it can see which files are meant
      js = js.replaceAll('import.meta.url', `new URL(${JSON.stringify(relative(join(site, DIR), path))}, import.meta.here).href`).replaceAll('import.meta.here', 'import.meta.url');
      return { contents: js, loader: 'js' };
    });
  } };
  const { metafile: { inputs, outputs } } = await esbuild.build({ ...common, entryPoints: [...entries].sort(), splitting: true, plugins: [places] });
  const out = Object.fromEntries(Object.entries(outputs).filter(([, o]) => o.entryPoint).map(([f, o]) => [o.entryPoint, f]));
  /** Every file an entry can't start without. */
  const needs = (f, later = false, got = new Set()) => { if (!got.has(f)) { got.add(f); for (const i of outputs[f].imports) if ((later || i.kind === 'import-statement') && outputs[i.path]) needs(i.path, later, got); } return got; };
  const ever = {};
  for (const p of pages) {
    const scripts = [...html[p].matchAll(SCRIPT)].map((m) => out[m[1]]), sheets = [...html[p].matchAll(SHEET)].map((m) => m[1]); let text = html[p];
    if (sheets.length) { // in the order the page has them: a later rule wins
      const css = (await esbuild.transform(sheets.map((s) => readFileSync(join(site, s), 'utf8')).join('\n'), { loader: 'css', minifyWhitespace: true, charset: 'utf8' })).code.replace(/url\((["']?)(?!data:|https?:|\/|#)/g, 'url($1../'), file = `${DIR}/${basename(p, '.html')}-${short(css)}.css`;
      writeFileSync(join(site, file), css); let n = 0; text = text.replace(SHEET, () => (n++ ? '' : `<link rel="stylesheet" href="${file}?v=${version}">`));
    }
    ever[p] = [...new Set([...scripts.flatMap((f) => [...needs(f, true)]), ...(scripts.some((f) => needs(f, true).size) ? Object.values(workers) : [])])];
    const ask = new Set(scripts.flatMap((f) => [...needs(f)])); for (const f of scripts) ask.delete(f);
    text = text.replace(SCRIPT, (m, src) => m.replace(/src="[^"]+"/, `src="${out[src]}"`)).replace(/<\/head>/, `${[...ask].map((f) => `<link rel="modulepreload" href="${f}">`).join('')}</head>`);
    writeFileSync(join(site, p), text);
  }
  // the scripts themselves stay home: whatever is left of them is code that no page reaches
  const unused = filesIn(join(site, 'src')).filter((f) => f.endsWith('.js')).map((f) => relative(site, f)).filter((f) => !inputs[f] && !Object.keys(workers).includes(f)); for (const f of filesIn(join(site, 'src'))) if (f.endsWith('.js')) rmSync(f);
  writeFileSync(join(site, 'pages.json'), JSON.stringify(ever));
  return { outputs, workers, entries: out, unused };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { outputs, unused } = await bundle(process.argv[2], process.argv[3]);
  if (process.argv.includes('--say')) { for (const [f, o] of Object.entries(outputs).sort((a, b) => b[1].bytes - a[1].bytes)) console.log(o.bytes, f, o.entryPoint ?? ''); console.log('no page reaches:', unused.join(' ')); }
}
