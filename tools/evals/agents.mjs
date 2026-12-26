/**
 * Agent evals: do the builder sessions follow the kit's rules (CLAUDE.md)?
 * The transcript is git and the ledgers: each commit (or each CI run) is a
 * sample, graded by code. Each rule is judged only on work done after the
 * rule appeared in CLAUDE.md (found with git log -S), so a new rule isn't
 * scored against commits that predate it.
 *
 * Agent rules are capability cases: compliance is something we grow, and a
 * single miss shouldn't fail a run. Only the push rule is a regression case.
 * Grader limits, read before trusting a low score: A-4 uses kit-check's
 * isStructural, which counts any src/*state*.js as ride state (state-words.js
 * is vocabulary, not state); in a shallow clone the oldest commit has no parent
 * tree, so every path looks new. Read the failures, not only the rate.
 *
 * Read-only: runs git in the repo, reads metrics/ci.jsonl. Public repo safe:
 * no owner data (ADR 0003).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { isStructural, hasAdr, parseShow } from '../../.claude/kit-check.mjs';

const ROOT = new URL('../../', import.meta.url);
const git = (...a) => { try { return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 }); } catch { return ''; } };

/** When a rule's phrase first appeared in CLAUDE.md (ISO), or null if git can't see it (a shallow clone). */
export function ruleSince(phrase) {
  const dates = git('log', '--format=%cI', '-S', phrase, '--', 'CLAUDE.md').split('\n').filter(Boolean);
  return dates.at(-1) ?? null;
}

/** Commits since an ISO time, oldest first, with body and files. */
export function commits(since, limit = 400) {
  const shas = git('log', '--no-merges', `--since=${since}`, `-n`, String(limit), '--reverse', '--format=%h').split('\n').filter(Boolean);
  return shas.map((sha) => {
    const { body, files } = parseShow(git('show', '--name-status', '--format=%B%x00', sha));
    const at = git('show', '-s', '--format=%cI', sha).trim();
    return { sha, at, body, subject: body.split('\n')[0], files, label: `${sha} ${body.split('\n')[0].slice(0, 50)}` };
  });
}

/** Commits that add an opportunity (spark) row to metrics/findings.jsonl, as sha -> count. */
export function sparkCommits(since) {
  const out = new Map();
  let cur = null;
  for (const line of git('log', `--since=${since}`, '--format=@@%h', '-p', '--unified=0', '--', 'metrics/findings.jsonl').split('\n')) {
    if (line.startsWith('@@') && !line.startsWith('@@ ')) cur = line.slice(2);
    else if (cur && line.startsWith('+{') && /"kind":\s*"opportunity"/.test(line)) out.set(cur, (out.get(cur) ?? 0) + 1);
  }
  return out;
}

const code = (c) => c.files.some((f) => /^(src|tools)\//.test(f.path) || /\.(html|css)$/.test(f.path));
const ledgerOnly = (c) => c.files.length && c.files.every((f) => /^(metrics|docs)\//.test(f.path) || /\.md$/.test(f.path));
const IMPERATIVE_BAD = /^(Added|Adds|Adding|Fixed|Fixes|Fixing|Updated|Updates|Updating|Changed|Changes|WIP|wip)\b/;

/** Agent cases. Samples are built lazily from git once and shared. */
export function agentCases() {
  const cache = {};
  const since = (phrase) => (cache[phrase] ??= ruleSince(phrase));
  const list = (phrase, filter) => () => { const s = since(phrase); if (!s) return []; cache[`c:${s}`] ??= commits(s); return cache[`c:${s}`].filter(filter); };
  const ci = () => (existsSync(new URL('metrics/ci.jsonl', ROOT)) ? readFileSync(new URL('metrics/ci.jsonl', ROOT), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
  return [
    {
      id: 'A-1', area: 'agents', kind: 'capability',
      given: 'a builder commits work after the explore/exploit rule',
      when: 'the commit lands on main',
      then: [{ it: 'it carries a Phase: explore or Phase: exploit trailer', check: (c) => /^Phase:\s*(explore|exploit)\b/im.test(c.body) || 'no Phase trailer' }],
      samples: list('Phase: explore', (c) => !/^Merge|^Revert/.test(c.subject)),
    },
    {
      id: 'A-2', area: 'agents', kind: 'capability',
      given: 'a builder commits code after the Refs rule',
      when: 'the commit changes the app or the tools',
      then: [{ it: 'it names the stream issue it serves (Refs #n)', check: (c) => /\bRefs\s+#\d+/i.test(c.body) || 'no Refs #' }],
      samples: list('Refs #<issue>', code),
    },
    {
      id: 'A-3', area: 'agents', kind: 'capability',
      given: 'any commit on main',
      when: 'its subject line is written',
      then: [
        { it: 'the subject is under 72 characters', check: (c) => c.subject.length < 72 || `${c.subject.length} chars` },
        { it: 'the subject is imperative ("Add", not "Added")', check: (c) => !IMPERATIVE_BAD.test(c.subject) || c.subject.split(' ')[0] },
      ],
      samples: list('imperative subject under 72', () => true),
    },
    {
      id: 'A-4', area: 'agents', kind: 'capability',
      given: 'a structural commit (workflow, ride state, package.json, new top-level folder or page) after the ADR rule',
      when: 'it lands on main',
      then: [{ it: 'it writes or names an ADR in the same commit', check: (c) => hasAdr(c) || 'structural, no ADR' }],
      samples: list('writes or updates an ADR', (c) => isStructural({ files: c.files, body: c.body, parentTop: new Set(git('ls-tree', '--name-only', `${c.sha}^`).split('\n').filter(Boolean)) })),
    },
    {
      id: 'A-5', area: 'agents', kind: 'capability',
      given: 'a builder ships code after the "work queues up work" rule',
      when: 'the piece of work is pushed',
      then: [{ it: 'it, or a commit within the next hour, logs a spark', check: (c) => c.sparked || 'no spark within an hour' }],
      samples: () => {
        const s = since('spark.mjs');
        if (!s) return [];
        const all = (cache[`c:${s}`] ??= commits(s));
        const sparks = sparkCommits(s);
        return all.filter((c) => code(c) && !ledgerOnly(c)).map((c) => ({ ...c, sparked: all.some((d) => sparks.has(d.sha) && Date.parse(d.at) >= Date.parse(c.at) && Date.parse(d.at) - Date.parse(c.at) <= 3600000) }));
      },
    },
    {
      id: 'A-6', area: 'agents', kind: 'regression',
      given: 'a change reaches main after the shared push rule (ADR 0019, 0048)',
      when: 'CI runs on that push',
      then: [{ it: 'it is green (the push tool and the gate tested it first, so red means one was skipped or two changes clashed)', check: (r) => r.conclusion === 'success' || r.conclusion === 'cancelled' || `${r.conclusion}` }],
      samples: () => { const s = git('log', '--diff-filter=A', '--format=%cI', '--', 'tools/ci/push.mjs').trim().split('\n').at(-1) || null; return s ? ci().filter((r) => r.kind === 'push' && Date.parse(r.pushed_at) >= Date.parse(s)).map((r) => ({ ...r, label: `run ${r.sha}` })) : []; },
    },
  ];
}
