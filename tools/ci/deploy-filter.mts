#!/usr/bin/env node
/**
 * Does this push to main change the live site? (docs/adr/0009)
 *
 *   node tools/ci/deploy-filter.mts --sha <full sha> --url <site url>
 *
 * Prints `deploy=true|false` and `reason=...` lines for $GITHUB_OUTPUT.
 * Compares the pushed commit against what is live (the site's version.json),
 * not against the previous push: a code push superseded in the ship queue by
 * a docs push, or reverted by the smoke, still ships with the next push.
 * Any doubt (live version unreadable, compare failed or not a fast-forward,
 * no files, a truncated file list) means deploy. Never exits non-zero.
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const REPO = process.env.GITHUB_REPOSITORY || 'ejclark/domestique';

/** Paths that never reach the served site's behavior: docs, metrics, the agent kit, Markdown, and tests, but not their fixtures: the site takes some along. */
export const DOCS_ONLY = [/^docs\//, /^metrics\//, /^\.claude(-plugin)?\//, /\.md$/, /^test\/(?!fixtures\/)/];

/** True when a path is docs, metrics, kit, a test or Markdown. */
export const isDocsPath = (path) => DOCS_ONLY.some((re) => re.test(path));

/**
 * Decide from the live version and a GitHub compare (live...pushed).
 * @param live short sha the site says it serves
 * */
export function decide(live: string|null, cmp: {status?: string, files?: {filename: string, previous_filename?: string}[]}|null): {deploy: boolean, reason: string} {
  if (!live) return { deploy: true, reason: 'live version unknown' };
  if (!cmp || cmp.status !== 'ahead') return { deploy: true, reason: `compare with live ${live}: ${cmp?.status ?? 'failed'}` };
  const files = (cmp.files ?? []).flatMap((f) => [f.filename, f.previous_filename]).filter(Boolean);
  if (!files.length) return { deploy: true, reason: `no changed files listed since live ${live}` };
  if ((cmp.files ?? []).length >= 300) return { deploy: true, reason: 'file list truncated at 300' };
  const site = files.filter((f) => !isDocsPath(f));
  if (site.length) return { deploy: true, reason: `${site.length} site file(s) changed since live ${live}, first ${site[0]}` };
  return { deploy: false, reason: `only docs, metrics, kit, tests or Markdown changed since live ${live}` };
}

/** The short sha in the live version.json ("abc1234 2026-12-19T10:00Z"), or null. */
async function liveSha(url) {
  try {
    const res = await fetch(`${url.replace(/\/?$/, '/')}version.json?t=${Date.now()}`, { signal: AbortSignal.timeout(5000), cache: 'no-store' });
    const sha = String((await res.json()).version ?? '').split(' ')[0];
    return /^[0-9a-f]{7,40}$/.test(sha) ? sha : null;
  } catch {
    return null;
  }
}

function compare(base, head) {
  try {
    return JSON.parse(execFileSync('gh', ['api', `repos/${REPO}/compare/${base}...${head}`], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] }));
  } catch {
    return null;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  let out = { deploy: true, reason: 'filter error' };
  try {
    const live = await liveSha(opt('--url') || 'https://ejclark.github.io/domestique/');
    out = decide(live, live ? compare(live, opt('--sha') || 'HEAD') : null);
  } catch {}
  console.log(`deploy=${out.deploy}\nreason=${out.reason.replace(/\n/g, ' ')}`);
}
