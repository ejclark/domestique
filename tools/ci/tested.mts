#!/usr/bin/env node
/**
 * Has GitHub tested these very files already? (ADR 0126) A pull request passes `test`, merges, and main tested the same files a second time
 * before it shipped: some eight minutes a release, and the next release waits behind it. When the merge is the pull request's own last
 * commit, file for file, that second run can only say what the first one said.
 *
 *   node tools/ci/tested.mts     on main, right after a merge; prints yes or no and why, and hands `tested` on to the jobs
 *
 * Anything it can't see for certain is a no, and everything is tested: a commit with one parent, a file that differs, no `test` that ended
 * green on that commit, GitHub not answering.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * @param o the files of both, and what GitHub's checks say of the pull request's last commit
 * */
export function tested({ trees, checks }: {trees: {merge: string, head?: string}, checks: {name: string, app: string, conclusion: string|null, at: string|null}[]}): {tested: boolean, why: string} {
  if (!trees.head) return { tested: false, why: 'no merge of a pull request' };
  if (trees.merge !== trees.head) return { tested: false, why: 'main brought in something the pull request was not tested with' };
  const own = checks.filter((c) => c.name === 'test' && c.app === 'github-actions'); // a held draft's check has another name (ADR 0110)
  if (!own.length || own.some((c) => c.conclusion !== 'success')) return { tested: false, why: own.length ? 'a `test` on it did not end green' : 'no `test` on it' };
  return { tested: true, why: 'the same files passed `test` in the pull request' };
}

/** What git and GitHub say of the commit that is checked out. */
function look(repo) {
  const run = (cmd, ...a) => execFileSync(cmd, a, { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const tree = (rev) => run('git', 'rev-parse', '--verify', `${rev}^{tree}`);
  const trees: { merge: string, head?: string } = { merge: tree('HEAD') };
  let sha; try { sha = run('git', 'rev-parse', '--verify', 'HEAD^2'); trees.head = tree('HEAD^2'); } catch { return { trees, checks: [] }; }
  const checks = JSON.parse(run('gh', 'api', `repos/${repo}/commits/${sha}/check-runs?check_name=test&filter=all&per_page=100`, '--jq', '[.check_runs[] | {name, app: .app.slug, conclusion, at: .completed_at}]'));
  return { trees, checks };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let said;
  try { said = tested(look(process.env.GITHUB_REPOSITORY ?? 'ejclark/domestique')); } catch (e) { said = { tested: false, why: `it could not be looked up (${String(e.message).split('\n')[0]})` }; }
  console.log(`${said.tested ? 'yes' : 'no'}: ${said.why}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `tested=${said.tested ? 'yes' : ''}\n`);
}
