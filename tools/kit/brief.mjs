#!/usr/bin/env node
/**
 * A whole builder brief from one task paragraph (P-290). Every brief used to
 * restate the same boilerplate (clone setup, off-limits files, commit
 * identity, push rule, reviewer walk, close-out, sparks, report shape), a few
 * hundred words an orchestrator wrote by hand per spawn. Now it writes only
 * the task; this prints the rest. The rules live here, once, and a test pins them.
 *
 *   node tools/kit/brief.mjs --task "<one paragraph>" --name <slug>
 *        [--findings F-1,P-2] [--files "<owned globs>"] [--no-src] [--private-ok]
 *        [--stream <id>] [--push-by "<time and zone>"]
 *
 * --no-src      tools, docs and skills only: never src/ or the app's pages and sheets
 * --private-ok  may read the private project folder for context (still never committed)
 * --push-by     a push cutoff, only when an evening needs one (no default)
 */
import { pathToFileURL } from 'node:url';

const PROJECT = '/mnt/project-files/domestique';

/** The setup line: a clone of the local mirror whose origin is the real remote (a local origin can't push). */
export const setup = (slug) =>
  `git clone -q file:///home/claude/ship2 /home/claude/${slug} && cd /home/claude/${slug} && git remote set-url origin "$(git -C /home/claude/ship2 remote get-url origin)" && git pull -q --rebase origin main && git switch -q -c ${slug}`;

/** Split a comma list into trimmed, non-empty ids. */
export const list = (s) => (typeof s === 'string' ? s.split(',').map((x) => x.trim()).filter(Boolean) : []);

/**
 * Build the brief text.
 * @param {{task: string, name: string, findings?: string[], files?: string, noSrc?: boolean, privateOk?: boolean, stream?: string, pushBy?: string}} o
 * @returns {string}
 */
export function brief(o) {
  if (!o.task || !String(o.task).trim()) throw new Error('--task "<one paragraph>" is required');
  if (!o.name || !/^[a-z0-9][a-z0-9-]*$/.test(o.name)) throw new Error('--name <slug> is required (lower case, digits, dashes)');
  const ids = o.findings || [];
  const idText = ids.length ? ids.join(' and ') : 'the finding';
  const stream = o.stream || 'kit';
  const limits = [
    o.files ? `Edit only ${o.files}; need another file, say so in your report.` : 'Edit only the files your task needs; ask before touching a hotspot (CLAUDE.md, Who owns what).',
    o.noSrc && 'Change tools, docs and skills only: never src/, the root *.html pages or root *.css sheets.',
    `Never open rider answers (answers*.json, ${PROJECT}/r*/, ${PROJECT}/strength-answers/) or held-out banks and keys (${PROJECT}/heldout*/); re-tests stay blind.`,
    o.privateOk
      ? `You may read the private project folder (${PROJECT}/) for context; nothing from it goes into the public repo.`
      : 'Public repo: no owner numbers or personal details in commits (ADR 0003); stay out of the private project folder.',
    'Do not call any mcp__hearthbot__ tools.',
  ].filter(Boolean);
  return [
    `You are a builder on Domestique (public repo ejclark/domestique, static no-build web app).`,
    '',
    `Task (${ids.length ? `${ids.join(', ')}; ` : ''}name ${o.name}): ${String(o.task).trim()}`,
    '',
    'Setup:',
    `\`${setup(o.name)}\``,
    'Read CLAUDE.md, the Rules index at the top of LESSONS.md and .claude/agents/builder.md first.',
    '',
    'Limits:',
    ...limits.map((l) => `- ${l}`),
    '',
    'Build and ship:',
    '- Failing test first; run `npm test` (300 s timeout).',
    '- Walk the lenses `node tools/loop/reviewers.mjs --show` names (skill `review`).',
    `- Commit with \`git -c user.name=Claude -c user.email=noreply@anthropic.com commit\`: imperative subject under 72 chars naming ${idText}, a why-body, \`Phase: explore|exploit\`, and the trailer \`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\`.`,
    `- Push only with \`node tools/ci/push.mjs\`${o.pushBy ? `, before ${o.pushBy}` : ''}; never push another way, red, or forced. It pushes your branch, never main. A conflict stops it: fix, then run it again. Don't open a pull request or mark one ready; report the branch.`,
    `- Close out with the pushed sha: \`node tools/kit/close.mjs --sha <sha>${ids.length ? ` --findings ${ids.join(',')}` : ''} --stream ${stream} --note "<what changed, for a rider>" --walked <lenses you walked>\`; log 1-3 sparks (\`node tools/loop/spark.mjs "..." --type feature|opportunity|provocation --from <sha>\`); commit that and push once more, before the pull request is marked ready.`,
    '',
    'Final message (under 200 words): pushed shas, the `npm test` pass/fail line, what is blocked, LESSONS added, spark ids, and the deploy-shots path if the site changed.',
  ].join('\n');
}

function main(argv) {
  const f = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) f[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  console.log(brief({
    task: typeof f.task === 'string' ? f.task : '',
    name: typeof f.name === 'string' ? f.name : '',
    findings: list(f.findings),
    files: typeof f.files === 'string' ? f.files : '',
    noSrc: f['no-src'] === true,
    privateOk: f['private-ok'] === true,
    stream: typeof f.stream === 'string' ? f.stream : undefined,
    pushBy: typeof f['push-by'] === 'string' ? f['push-by'] : undefined,
  }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
