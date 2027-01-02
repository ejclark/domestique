#!/usr/bin/env node
/**
 * What the bundler already knows about code that nobody uses, and two shapes that hide it from the bundler (docs/adr/0142). Runs in every release on the bundle that is
 * made there anyway (test/ship/bundle.test.ts). Nothing here may be new:
 *   file     no page reaches it (one that holds only types has nothing to reach)
 *   export   no page takes it, and its own file names it only once: it is there for nobody, or for a test or a tool alone
 *   barrel   one file hands on what another file has. Import it from where it is
 *   catalog  a list put together from other files' things keeps all of them in every page that opens it
 * What stood here when this began is named in old.json, by name: a line leaves it when the code goes, and none is ever added. A list whose every entry can be asked for while
 * the app runs says so where it stands: `any of them can be asked for`, with what asks. A script that is wanted but whose screen isn't there yet says `Waits for its screen: <which>,
 * by <a day>` (Eric, Dec 31: weigh an idea that never came online before it goes): it passes until that day, and then it gets its screen, a new day or its leave.
 *   node tools/bundle/dead.mts            all of it, what is new marked
 *   node tools/bundle/dead.mts --gone     take what is gone out of old.json
 */
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { emit, onDisk, served } from '../ts/js.mts';
import { bundle } from './bundle.mts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), OLD = new URL('old.json', import.meta.url);
/** Without its notes, so that a name in a comment is no use of it. */
export const bare = (js) => js.replace(/\/\*[^]*?\*\//g, (c) => (/any of them can be asked for/i.test(c) ? '/*asked*/' : '')).replace(/(^|[^:'"`\\])\/\/(.*)$/gm, (m, a, c) => (/any of them can be asked for/i.test(c) ? `${a}/*asked*/` : a));
const times = (js, name) => js.match(new RegExp(`(?<![\\w$.])${name.replace(/\$/g, '\\$')}(?![\\w$])`, 'g'))?.length ?? 0;

/** One script's two hidden shapes. */
export function shapes(js: string): string[] {
  js = bare(js); const out = [];
  for (const m of js.matchAll(/^\s*export\s*(\*(?:\s*as\s+\w+)?|\{[^}]*\})\s*from\s*['"]([^'"]+)['"]/gm)) out.push(...(m[1][0] === '*' ? [`barrel * of ${m[2]}`] : m[1].slice(1, -1).split(',').map((x) => x.trim().split(/\s+as\s+/).pop()).filter(Boolean).map((n) => `barrel ${n}`)));
  const from = new Set([...js.matchAll(/^\s*import\s+([^'"]+?)\s+from\s*['"]\./gm)].flatMap((m) => m[1].replace(/[{}*]/g, ' ').split(',').map((x) => x.trim().split(/\s+/).pop())).filter(Boolean));
  for (const m of js.matchAll(/^\s*export\s*\{([^}]*)\}\s*;?\s*$/gm)) for (const x of m[1].split(',')) { const n = x.trim().split(/\s+/)[0]; if (from.has(n)) out.push(`barrel ${n}`); }
  for (const m of js.matchAll(/^(\/\*asked\*\/\s*)?(?:export\s+)?const\s+(\w+)\s*=\s*(\/\*asked\*\/)?\s*([^;]*);[^\n]*?(\/\*asked\*\/)?$/gm)) {
    const [all, a, name, b, is, c] = m; if (a || b || c || (is[0] === '[' && !all.includes('export')) /* a few of its own, used here */ || !/^(\{|\[|Object\.(fromEntries|assign|freeze)\()/.test(is) || /=>\s*\{[^}]*\n/.test(is)) continue;
    const glued = [...from].filter((n) => new RegExp(`(\\.\\.\\.|Object\\.\\w+\\(\\s*)${n}(?![\\w.(])|(?<=[{,[]\\s*)${n}(?=\\s*[,}\\]])`).test(is)); if (glued.length > 1 || (glued.length === 1 && new RegExp(`Object\\.(values|entries)\\(\\s*${glued[0]}\\)`).test(is) && new RegExp(`\\*\\s*as\\s+${glued[0]}\\b`).test(js))) out.push(`catalog ${name}`);
  }
  return [...new Set(out)];
}

/** Said in the script itself, and good until its day. */
export const waits = (js: string, today: string = new Date().toISOString().slice(0, 10)) => (/waits for its screen: [^]*?\bby (\d{4}-\d\d-\d\d)/i.exec(js)?.[1] ?? '') >= today;

/** Does any of it run? A file of types alone reaches no page, and needs none: the type checker says when nobody uses it. */
const runs = (js: string) => bare(js).replace(/export\s*\{\s*\};?/g, '').trim() !== '';

/** @param made what bundle() gave @param files every script of ours */
export function dead({ unused, spare }: {unused: string[], spare: Record<string, string[]>}, read: (file: string) => string, files: string[]): string[] {
  const lone = Object.entries(spare).flatMap(([f, names]) => { const js = bare(read(f)); return names.filter((n) => times(js, n) === 1 && !shapes(js).includes(`barrel ${n}`)).map((n) => `${f}: export ${n}`); });
  return [...unused.filter((f) => runs(read(f)) && !waits(read(f))).map((f) => `${f}: file`), ...lone, ...files.flatMap((f) => shapes(read(f)).map((s) => `${f}: ${s}`))].sort();
}
export const old = () => JSON.parse(readFileSync(OLD, 'utf8'));

/** All of it in a source folder. */
export async function find(root = ROOT) {
  const made = mkdtempSync(join(tmpdir(), 'dead-')), script = (d) => (readdirSync(join(root, d), { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && !f.includes('vendor')).map((f) => `${d}/${f.replace(/ts$/, 'js')}`);
  try {
    for (const f of [...readdirSync(root).filter((x) => /\.(html|css)$|^pulse\.[jt]s$/.test(x)), 'src']) cpSync(join(root, f), join(made, f), { recursive: true, filter: (x) => !/\.(mp4|webp|jpg|bin)$/.test(x) });
    emit(made); return dead(await bundle(made, 'dead'), (f) => `${served(onDisk(join(root, f)))}`, script('src'));
  } finally { rmSync(made, { recursive: true, force: true }); }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const now = await find(), was = old();
  if (process.argv.includes('--gone')) writeFileSync(OLD, `${JSON.stringify(was.filter((x) => now.includes(x)), null, 1)}\n`);
  for (const x of now) console.log(was.includes(x) ? `      ${x}` : `NEW   ${x}`);
  console.log(`${now.length}, ${now.filter((x) => !was.includes(x)).length} new`);
}
