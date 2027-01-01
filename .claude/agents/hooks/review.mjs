/** At the end of a turn, and before a commit, ask Domestique's own checks about the work so far and hand back what they stop. It holds no rule of its own, and says nothing anywhere else. */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const { cwd = process.cwd(), stop_hook_active: again, hook_event_name: at, tool_input } = JSON.parse(readFileSync(0, 'utf8') || '{}');
const git = (at, ...a) => { try { return execFileSync('git', ['-C', at, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
// A cloud job starts one folder above the repo; a laptop starts in it.
const repo = git(cwd, 'rev-parse', '--show-toplevel') || join(cwd, 'domestique');
if (again || !/[:/]ejclark\/domestique(\.git)?$/.test(git(repo, 'remote', 'get-url', 'origin')) || !existsSync(join(repo, 'tools/coach/ratchet.mts'))) process.exit(0);
if (at === 'PreToolUse') { // Claude Code asks about any command it can't take apart, such as one with $(…) in it: only a commit, and only one in this repo, is ours
  const said = tool_input?.command ?? '', i = said.search(/\bgit\b[^\n|;&]*\bcommit\b/), there = i < 0 ? null : [...said.slice(0, i + 200).matchAll(/(?:\bcd|\bgit -C)\s+["']?(\/[^\s"';&]+)/g)].at(-1)?.[1];
  if (i < 0 || (there && there !== repo && !there.startsWith(`${repo}/`))) process.exit(0);
}
const touched = `${git(repo, 'diff', '--name-only', 'origin/main...HEAD')}\n${git(repo, 'status', '--porcelain')}`;
if (!/\.m?ts$/m.test(touched)) process.exit(0);
const r = spawnSync('npm', ['run', '--silent', at === 'PreToolUse' ? 'quick' : 'review'], { cwd: repo, encoding: 'utf8', env: { ...process.env, COMMIT: tool_input?.command ?? '' } });
if (r.status) { // 2 hands the words back to whoever is writing. A review that couldn't run says so too, or nobody would know it was off
  console.error(r.status === 1 ? r.stdout : `The code review didn't run: npm run review\n${String(r.stderr || r.error).slice(0, 300)}`);
  process.exit(2);
}
