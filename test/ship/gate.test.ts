/** The check a pull request has to pass (ADR 0048): the owner's rule on main asks for it by the name `test`. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { files } from '../../tools/ci/files.mts';

const yml = readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8').replace(/^\s*#.*\n/gm, '');
/** One job's text. */
const job = (name) => yml.split('\njobs:\n')[1].match(new RegExp(`^  ${name}:\\n((?:    .*\\n|\\n)+)`, 'm'))?.[1] ?? '';

test('the check is there by its name on every pull request: renamed or filtered, nothing could merge until the owner edits his rule', () => {
  assert.ok(job('test'), 'no job called test');
  const on = yml.match(/^on:\n([^]*?)^permissions:/m)[1];
  const [, types, more] = on.match(/^  pull_request:\n    types: \[(.*)\]\n(    )?/m);
  assert.deepEqual([types.split(', '), more], [['opened', 'synchronize', 'reopened', 'ready_for_review'], undefined], 'GitHub\'s own three and one more; no paths or branches: a check that never starts keeps a pull request waiting forever');
});

/** What the walk's job hands on, by the rule in the file. A step that never ran gives null, which equals '' to GitHub. */
const cleared = (owed, outcome = 'success') => new Function('steps', `return ${job('reading').match(/^      cleared: \$\{\{ (.*) \}\}$/m)[1]}`)({ walk: { outcome, outputs: { owed: owed ?? '' } } });
/** The name GitHub gives the last job, worked out by the rule in the file. @param o word: what arrived, when not what was handed on */
const named = ({ owed, unit = 'success', reading = 'success', e2e = 'success', faults = 'success', questions = 'success', home = 'success', inside = 'success', word = cleared(owed), unsaid = '', draft = false, action = 'synchronize' }: {owed?: string, unit?: string, e2e?: string, word?: string; reading?: string; faults?: string; questions?: string; home?: string; inside?: string; unsaid?: string; draft?: boolean; action?: string }) => new Function('github', 'needs', `return ${job('test').match(/^    name: \$\{\{ (.*) \}\}$/m)[1]}`)({ event: { action, pull_request: { draft } } }, { unit: { result: unit }, reading: { result: reading, outputs: { cleared: word } }, e2e: { result: e2e }, faults: { result: faults }, questions: { result: questions }, home: { result: home }, inside: { result: inside, outputs: { unsaid } } });
/** Does it pass? Its one step, with the results filled in. */
const passes = (o) => {
  const step = job('test').match(/- run: '(.*)'/)[1];
  assert.equal(step, NEEDED.map((j) => `[ "\${{ needs.${j}.result }}" = success ]`).join(' && '));
  return NEEDED.every((j) => (o[j] ?? 'success') === 'success');
};
const MERGE_ASKS_FOR = 'test';
const NEEDED = ['unit', 'reading', 'e2e', 'questions', 'faults', 'home', 'inside'];

test('a held draft that only owes a reading passes under another name, so no merge can ever use its green (ADR 0110)', () => {
  const held = { owed: 'strength.html ride.html' };
  assert.equal(passes(held), true, 'no failure, so no mail');
  assert.notEqual(named(held), MERGE_ASKS_FOR);
  assert.match(named(held), /held.*owed/, 'and the check says what it waits for');
  for (const word of ['', null]) assert.notEqual(named({ word }), MERGE_ASKS_FOR, 'the word got lost on the way (GitHub drops one that looks like a secret): held, never cleared');
  for (const outcome of ['failure', 'cancelled', 'skipped', undefined]) assert.equal(cleared('', outcome === undefined ? null : outcome), '', `the walk ${outcome}: nobody looked`);
});

test('a draft with another one inside it that nobody spoke for is held too, and so is a run by hand, which has no text to read (ADR 0124)', () => {
  assert.notEqual(named({ unsaid: 'yes' }), MERGE_ASKS_FOR);
  assert.equal(named({ unsaid: 'yes', e2e: 'failure' }), MERGE_ASKS_FOR, 'broken goes first');
  const out = (event, unsaid) => new Function('steps', 'github', `return ${job('inside').match(/^      unsaid: \$\{\{ (.*) \}\}$/m)[1]}`)({ look: { outputs: { unsaid } } }, { event_name: event });
  assert.deepEqual([out('pull_request', null), out('pull_request', 'yes'), out('workflow_dispatch', null)], ['', 'yes', 'yes']);
});

test('ready and really broken is red, by the name a merge asks for, whether or not it owes a reading', () => {
  for (const owed of ['', 'strength.html']) for (const bad of ['failure', 'cancelled', 'skipped']) for (const which of NEEDED) {
    assert.deepEqual([passes({ owed, [which]: bad }), named({ owed, [which]: bad })], [false, MERGE_ASKS_FOR], `${which} ${bad}, owes "${owed}"`);
  }
});

test('a draft still being built mails nobody and can never be merged by what it ran: whatever passed or failed, it has no `test`', () => {
  for (const owed of ['', 'strength.html']) for (const unsaid of ['', 'yes']) for (const how of ['success', 'failure', 'cancelled', 'skipped']) for (const which of NEEDED) {
    assert.equal(named({ draft: true, owed, unsaid, [which]: how }), owed || unsaid ? 'held, something is owed' : 'held, still a draft', `${which} ${how}, owes "${owed}${unsaid}"`);
  }
  const lets = (name, github) => new Function('github', `return ${(job(name).match(/^    continue-on-error: \$\{\{ (.*) \}\}$/m)?.[1] ?? 'false').replace('pull_request.draft', 'pull_request?.draft')}`)(github);
  for (const name of [...NEEDED, 'test']) {
    assert.equal(lets(name, { event: { pull_request: { draft: true } } }), true, `${name}: a draft's failure stays on the pull request`);
    for (const strict of [{ event: { action: 'ready_for_review', pull_request: { draft: false } } }, { event: {} }, { event: { action: 'reopened', pull_request: { draft: true } } }]) assert.equal(lets(name, strict), false, `${name}: ready, on main, by hand or opened again, a failure fails the run`);
  }
  assert.equal(lets('ship', { event: {} }), false);
  assert.equal(yml.match(/^    continue-on-error/gm).length, NEEDED.length + 1, 'no other job');
});

test('a draft opened again is strict: its commit may still carry a green `test` from when it was ready, and only a new one replaces that', () => {
  for (const which of NEEDED) assert.equal(named({ draft: true, action: 'reopened', [which]: 'failure' }), MERGE_ASKS_FOR, which);
  assert.notEqual(named({ draft: true, action: 'reopened', owed: 'strength.html' }), MERGE_ASKS_FOR);
});

test('the thumb press lets a draft off too, and runs again when it is marked ready', () => {
  const thumb = readFileSync(new URL('../../.github/workflows/thumb-press.yml', import.meta.url), 'utf8');
  assert.match(thumb, /^  pull_request:\n    types: \[opened, synchronize, reopened, ready_for_review\]$/m);
  assert.match(thumb, /^    continue-on-error: \$\{\{ github\.event\.pull_request\.draft == true \}\}$/m);
});

test('a draft with a broken part ends on a red check: GitHub calls a part that was let off a success, so the last check asks how each really ended', () => {
  const step = job('test').match(/- name: How each part of a draft really ended\n        if: github\.event\.pull_request\.draft == true && github\.event\.action != 'reopened'\n[^]*?        run: \|\n((?: {10}.*\n)+)/)[1].replace(/^ {10}/gm, '');
  const dir = mkdtempSync(join(tmpdir(), 'gate-'));
  /** What the step ends with when GitHub lists these. gh is made up; its --jq is really run, so the shape asked for is the shape GitHub gives. */
  const ends = (jobs, answers = true) => {
    writeFileSync(join(dir, 'jobs.json'), JSON.stringify({ jobs }));
    writeFileSync(join(dir, 'gh'), answers ? '#!/bin/bash\njq -r "${@: -1}" jobs.json\n' : '#!/bin/bash\nexit 1\n', { mode: 0o755 });
    return spawnSync('bash', ['-e', '-c', step], { cwd: dir, env: { ...process.env, PATH: `${dir}:${process.env.PATH}` }, encoding: 'utf8' });
  };
  const part = (name, conclusion = 'success') => ({ name, status: conclusion ? 'completed' : 'in_progress', conclusion });
  const all = ['unit (1/3)', 'unit (2/3)', 'unit (3/3)', 'reading', 'e2e (1/6)', 'e2e (2/6)', 'e2e (3/6)', 'e2e (4/6)', 'e2e (5/6)', 'e2e (6/6)', 'questions', 'faults', 'home', 'inside'].map((n) => part(n));
  const rest = [part('held, still a draft', null), part('ship', 'skipped')];
  assert.equal(ends([...all, ...rest]).status, 0, 'all passed');
  for (const how of ['failure', 'cancelled', 'timed_out']) {
    const r = ends([...all.with(4, part('e2e (1/6)', how)), ...rest]);
    assert.notEqual(r.status, 0, how); assert.match(r.stdout, /e2e \(1\/6\)/, 'and says which');
  }
  assert.notEqual(ends([...all.slice(1), ...rest]).status, 0, 'a part that is not there');
  assert.notEqual(ends(all, false).status, 0, 'GitHub gave no answer');
  rmSync(dir, { recursive: true });
});

test('a page without a reading is let by in the tests alone: whether it may go is the walk\'s word, and a merge and a ship both wait for that (ADR 0129)', () => {
  const unit = job('unit'), walk = job('reading');
  assert.match(unit, /- name: Pages that have no reading of their own\n        id: unread\n        run: \|\n          owed=\$\(node tools\/critic\/gate\.m[jt]s --owed\)\n/, 'on a line of its own, so a crash stops the job');
  assert.match(unit, /- name: Gate\n        env:\n          CRITIC_OWED: \$\{\{ steps\.unread\.outputs\.owed \}\}\n/);
  assert.equal(yml.match(/CRITIC_OWED/g).length, 1);
  const rule = (name) => job(name).match(/^    if: (.*)$/m)[1];
  assert.equal(rule('reading'), rule('unit'), 'whenever the tests run, the walk does');
  assert.match(job('test').match(/^    needs: \[(.*)\]$/m)[1], /\breading\b/);
  assert.match(job('ship').match(/^    needs: \[(.*)\]$/m)[1], /\breading\b/);
  assert.doesNotMatch(walk.replace(/^    continue-on-error: \$\{\{ github\.event\.pull_request\.draft == true .*\n/m, ''), /continue-on-error|\|\| true/, 'let off for a draft alone');
  const said = walk.match(/run: timeout \d+ node tools\/critic\/same\.m[jt]s \$\{\{ (.*) \}\}$/m)[1];
  const word = (github) => new Function('github', `return ${said.replace('github.event.pull_request.draft', 'github.event.pull_request?.draft')}`)(github);
  assert.deepEqual([word({ event: { pull_request: { draft: true } } }), word({ event: { pull_request: { draft: false } } }), word({ event: {} })], ['--draft', '', ''], 'only a draft may owe one: ready, or on main, it is red');
  assert.equal(named({}), MERGE_ASKS_FOR, 'nothing owed: the check a merge asks for');
});

test('it runs on every branch, even when a job it needs failed, because GitHub counts a skipped check as passed', () => {
  assert.match(job('test'), /^    if: always\(\) && github\.ref != 'refs\/heads\/main'$/m);
});

test('a pull request can only read, and never goes live by itself', () => {
  assert.match(yml, /^permissions:\n  contents: read\n/m);
  for (const name of ['unit', 'e2e', 'test']) assert.doesNotMatch(job(name), /: write|secrets\.|deploy-pages/, name);
  assert.match(job('ship'), /github\.event_name != 'pull_request' && github\.ref == 'refs\/heads\/main'/);
});

test('no workflow waits for an event GitHub turns away: pull_request_target on a public repository, since Dec 2, 2026', () => {
  for (const file of files(/^\.github\/workflows\/.*\.yml$/)) assert.doesNotMatch(readFileSync(file, 'utf8').replace(/^\s*#.*\n/gm, ''), /pull_request_target/, `${file} would fail at startup every time, and nothing in it would run`);
});

test('every workflow file can be read: a value with ": " in it, outside quotes, breaks the whole file, and GitHub then fails it on every push (Dec 30)', () => {
  const broken = (text: string) => text.split('\n').filter((l) => /^\s*(- )?[\w-]+: +(?!['"|>&*[{#]).*(: |:$)/.test(l.replace(/ #.*/, '')));
  assert.equal(broken("    if: github.event.issue.title == 'Bell, never close it: the app rings here'").length, 1, 'the one that got through');
  const dir = new URL('../../.github/workflows/', import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.yml'))) assert.deepEqual(broken(readFileSync(new URL(f, dir), 'utf8')), [], f);
});
