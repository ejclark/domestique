#!/usr/bin/env node
/**
 * Bundles the built site: every script and style a page needs in a few files, named by what is in them. Only a release does this (build-site.sh); here and on
 * the laptop the source runs as it is.
 *   node tools/bundle/bundle.mts <built site> <version> [--say]     --say: every file and its size (what no page reaches: dead.mts)
 * pages.json, for sw.ts: every script that each page can ever ask for, so that it can have them all before the site moves on.
 * What a page names in its html is an entry. Code is cut into pieces (SPLIT) that don't name each other: only run-<hash>.js knows all the names, so a change
 * renames its own piece and that one. Pictures, films and shapes keep their names; a script that finds them beside itself (import.meta.url) goes on finding them.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { filesIn, slimCss } from '../weight/slim.mts';
import { pinned } from './rspack.mts';

export const DIR = 'b';
const SCRIPT = /<script type="module" src="([^":?]+\.[jt]s)(?:\?[^"]*)?"><\/script>/g, SHEET = /<link rel="stylesheet" href="([^":?]+\.css)(?:\?[^"]*)?"\s*\/?>/g;
const short = (text) => createHash('sha256').update(text).digest('hex').slice(0, 10);
/** In bytes of our own source, notes included. Smaller pieces: less again after a release, more files and a little more on a first visit. Weighed on 13 real releases (docs/adr/0131). */
const SPLIT = { chunks: 'all', minSize: 10000, maxSize: 70000, maxInitialRequests: 100, maxAsyncRequests: 100, enforceSizeThreshold: 1e9 };

/** Three things a bundler can't know by itself: which scripts are meant by a name put together at run time, and where a picture, film or shape beside a script is once the script has moved. */
function places(js, file, from) {
  js = js.replace(/import\(`\$\{(\w+)\}/g, (all, name) => { const at = new RegExp(`\\b${name} = '([^']*)'`).exec(js)?.[1]; return at === undefined ? all : `import(\`${at}`; });
  js = js.replace(/import\((?=[\w$])/g, 'import(/* webpackIgnore: true */ '); // an address worked out on the page (the hearing test's reader): the browser finds it, not the bundler
  js = js.replace(/(new Worker\(new URL\('[^']+', )import\.meta\.url/g, '$1import.meta.here'); // a worker is a script: the bundler finds it
  return js.replaceAll('import.meta.url', `new URL(${JSON.stringify(relative(from, file))}, import.meta.here).href`).replaceAll('import.meta.here', 'import.meta.url');
}

/**
 * The app gets ready for the next version by reading its scripts for the files they name (src/swap.ts, and every phone has an older copy of it). The runtime's import("./"+name) reads
 * as a file called "./", which no site has, so a ride would never be offered the update (found by tools/e2e/from-live.mts, Dec 29). In other quotes it says the same to a browser.
 */
const readable = (rspack) => ({ apply: (c) => c.hooks.thisCompilation.tap('readable', (all) => all.hooks.processAssets.tap({ name: 'readable', stage: rspack.Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_SIZE + 50 }, (assets) => {
  for (const f of Object.keys(assets)) if (/^run-.*\.[jt]s$/.test(f)) all.updateAsset(f, (was) => { const now = new rspack.sources.ReplaceSource(was); for (const m of `${was.source()}`.matchAll(/import\("\.\/"/g)) now.replace(m.index + 7, m.index + 10, '`./`'); return now; });
})) });

/** What the bundler says it made, as far as we read it. */
type Module = { modules?: Module[], moduleType?: string, nameForCondition?: string, providedExports?: string[], usedExports?: string[]|boolean };
type Chunk = { id: string, files: string[], children: string[], entry: boolean, modules?: Module[] };
type Stats = { chunks: Chunk[], entrypoints: Record<string, { chunks: string[] }>, modules?: Module[] };

/** @param o maps: beside each script, where each piece of it came from; never published (where.mts) */
export async function bundle(site: string, version: string, { maps = false, split = {} }: { maps?: boolean, split?: Loose } = {}) {
  const rspack = await pinned();
  site = resolve(site); mkdirSync(join(site, DIR), { recursive: true });
  const pages = readdirSync(site).filter((f) => f.endsWith('.html')), html = Object.fromEntries(pages.map((p) => [p, readFileSync(join(site, p), 'utf8')]));
  /** One entry for each script of each page, and one runtime a page: pages then share pieces but not each other's leftovers, and a piece that two scripts of a page use runs once. */
  const asked = Object.fromEntries(pages.map((p) => [p, [...new Set([...html[p].matchAll(SCRIPT)].map((m) => m[1]))]]));
  const group = (p) => pages.find((o) => `${asked[o]}` === `${asked[p]}`), name = (p, src) => `${basename(group(p), '.html')}~${src}`, entries = pages.filter((p) => group(p) === p).flatMap((p) => asked[p].map((src) => [p, src])); // the list of apps has two addresses
  const own = filesIn(join(site, 'src')).filter((f) => f.endsWith('.js')), was = new Map<string, string>(own.map((f) => [f, readFileSync(f, 'utf8')]));
  for (const [f, js] of was) { const now = places(js, f, join(site, DIR)); if (now !== js) writeFileSync(f, now); }
  const stats = !entries.length ? { chunks: [], entrypoints: {} } : await new Promise<Stats>((ok, no) => {
    const all = rspack({
      mode: 'production', context: site, target: ['web', 'es2022'], devtool: 'hidden-source-map', performance: false, // always made, or the names would differ from those of a build that keeps them; the script itself never says so
      entry: Object.fromEntries(entries.map(([p, src]) => [name(p, src), `./${src}`])),
      output: { path: join(site, DIR), module: true, chunkFormat: 'module', chunkLoading: 'import', workerChunkLoading: 'import', filename: ({ chunk }) => `${chunk.name?.startsWith('run~') ? 'run' : 'c'}-[contenthash:10].js`, chunkFilename: 'c-[contenthash:10].js', publicPath: 'auto' },
      module: { parser: { javascript: { url: false, importMeta: false } }, rules: [{ test: /\.[jt]s$/, type: 'javascript/esm' }] },
      plugins: [readable(rspack)],
      optimization: { runtimeChunk: { name: (e) => `run~${e.name.split('~')[0]}` }, splitChunks: { ...SPLIT, ...split }, minimizer: [new rspack.SwcJsMinimizerRspackPlugin({ extractComments: false, minimizerOptions: { module: true, format: { comments: false } } })] },
    });
    all.run((e, s) => { const j = s?.toJson({ all: false, errors: true, warnings: true, entrypoints: true, chunks: true, chunkModules: true, nestedModules: true, orphanModules: true, dependentModules: true, chunkModulesSpace: Infinity, nestedModulesSpace: Infinity, chunkRelations: true, ids: true, modules: true, modulesSpace: Infinity, providedExports: true, usedExports: true }); all.close(() => (e || j.errors.length || j.warnings.length ? no(e ?? new Error([...j.errors, ...j.warnings].map((x) => x.message).join('\n'))) : ok(j))); });
  }).catch((e) => { for (const [f, js] of was) writeFileSync(f, js); throw e; }); // as it was: a way back then sends the scripts themselves (build-site.sh)
  const by = new Map(stats.chunks.map((c) => [c.id, c])), js = (c) => c.files.filter((f) => f.endsWith('.js')).map((f) => `${DIR}/${f}`), code = (l) => l.flatMap((m) => (m.modules ? code(m.modules) : m.moduleType?.startsWith('javascript/') && m.nameForCondition ? [relative(site, m.nameForCondition)] : []));
  /** The piece that an entry begins in: the last to be asked for, it asks for the others. */
  const entry = Object.fromEntries(entries.map(([p, src]) => [name(p, src), js(stats.entrypoints[name(p, src)].chunks.map((id) => by.get(id)).find((c) => c.entry))[0]])), first = Object.fromEntries(entries.map(([p, src]) => [entry[name(p, src)], src]));
  const outputs = Object.fromEntries(stats.chunks.flatMap((c) => js(c).map((f) => [f, { entryPoint: first[f], inputs: code(c.modules ?? []), bytes: readFileSync(join(site, f)).length }])));
  /** What an entry can't start without; later: and everything it can ever ask for. */
  const starts = (e) => stats.entrypoints[e].chunks.flatMap((id) => js(by.get(id)));
  const later = (e) => { const got = new Set<string>(), go = (id) => { if (!got.has(id)) { got.add(id); by.get(id).children.forEach(go); } }; stats.entrypoints[e].chunks.forEach(go); return [...got].flatMap((id) => js(by.get(id))); };
  const ever: Loose = {};
  for (const p of pages) {
    const mine = asked[p].map((src) => name(p, src)), sheets = [...html[p].matchAll(SHEET)].map((m) => m[1]); let text = html[p];
    if (sheets.length) { // in the order the page has them: a later rule wins
      const css = sheets.map((s) => slimCss(readFileSync(join(site, s), 'utf8'))).join('\n').replace(/url\((?!["']?(?:data:|https?:|\/|#|%23))(["']?)/g, 'url($1../'), file = `${DIR}/${basename(p, '.html')}-${short(css)}.css`;
      writeFileSync(join(site, file), css); let n = 0; text = text.replace(SHEET, () => (n++ ? '' : `<link rel="stylesheet" href="${file}?v=${version}">`));
    }
    ever[p] = [...new Set(mine.flatMap(later))];
    const ask = new Set(mine.flatMap(starts)); for (const e of mine) ask.delete(entry[e]);
    text = text.replace(SCRIPT, (m, src) => m.replace(/src="[^"]+"/, `src="${entry[name(p, src)]}"`)).replace(/<\/head>/, `${[...ask].map((f) => `<link rel="modulepreload" href="${f}">`).join('')}</head>`);
    writeFileSync(join(site, p), text);
  }
  // the scripts themselves stay home: whatever is left of them is code that no page reaches
  if (!maps) for (const f of readdirSync(join(site, DIR))) if (f.endsWith('.map')) rmSync(join(site, DIR, f));
  const used = new Set(Object.values(outputs).flatMap((o) => o.inputs)), unused = own.map((f) => relative(site, f)).filter((f) => !used.has(f)); for (const f of own) rmSync(f);
  /** What a script gives and no page takes. The bundler leaves it out of the bundle by itself; dead.mts asks whether it is still in our source for anybody. */
  const spare: Loose = {}, look = (l) => { for (const m of l ?? []) { look(m.modules); if (m.nameForCondition && m.providedExports && m.usedExports !== true) { const f = relative(site, m.nameForCondition), left = m.providedExports.filter((n) => !m.usedExports?.includes(n)); if (left.length && was.has(m.nameForCondition)) spare[f] = left; } } }; look(stats.modules);
  writeFileSync(join(site, 'pages.json'), JSON.stringify(ever));
  return { outputs, entries: entry, unused, spare, stats };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { outputs } = await bundle(process.argv[2], process.argv[3], { maps: Boolean(process.env.MAPS) });
  if (process.argv.includes('--say')) for (const [f, o] of Object.entries(outputs).sort((a, b) => b[1].bytes - a[1].bytes)) console.log(o.bytes, f, o.entryPoint ?? '');
}
