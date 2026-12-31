/**
 * axe-core, the open checker most accessibility tools are built on (Deque, MPL-2.0), for a machine that has it only while a check runs: the app has no dependencies (ADR 0008).
 * AXE names a file that is there already; without it the one version we pin is fetched into a temp folder.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const AXE_VERSION = '4.14.1';

/** Its source, to be run in a page. @returns {string} */
export function axeSource() {
  if (process.env.AXE) return readFileSync(process.env.AXE, 'utf8');
  const dir = mkdtempSync(join(tmpdir(), 'axe-'));
  const r = spawnSync('npm', ['install', '--prefix', dir, '--no-save', '--no-package-lock', '--no-audit', '--no-fund', '--ignore-scripts', `axe-core@${AXE_VERSION}`], { encoding: 'utf8', timeout: 90000 });
  if (r.status) throw new Error(`axe-core ${AXE_VERSION} could not be fetched: ${r.stderr.slice(-300)}`);
  process.env.AXE = join(dir, 'node_modules/axe-core/axe.min.js');
  return readFileSync(process.env.AXE, 'utf8');
}

/** What axe is asked: WCAG 2.2 A and AA, and its own best practices apart. */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
/** In-page: each fault as { rule, impact, best, help, html, target, say }. */
export const ASK = `(async () => {
  const r = await axe.run(document, { runOnly: { type: 'tag', values: ${JSON.stringify(TAGS)} }, resultTypes: ['violations'], rules: { 'target-size': { enabled: true } } });
  return r.violations.flatMap((v) => v.nodes.map((n) => ({ rule: v.id, impact: n.impact ?? v.impact, best: v.tags.includes('best-practice'), help: v.help, html: n.html.replace(/\\s+/g, ' ').slice(0, 160), target: n.target.flat().join(' '), why: (n.any[0] ?? n.all[0] ?? n.none[0])?.message?.slice(0, 200) ?? '' })));
})()`;

/** Run it on the page that is open. @param {{evaluate: Function}} p @param {string} source */
export async function axeOn(p, source) {
  if (!(await p.evaluate(`typeof axe === 'object' && Boolean(axe.run)`))) await p.evaluate(`${source}; true`);
  return p.evaluate(ASK);
}
